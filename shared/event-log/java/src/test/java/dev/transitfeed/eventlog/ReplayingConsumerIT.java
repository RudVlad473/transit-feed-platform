package dev.transitfeed.eventlog;

import static org.assertj.core.api.Assertions.assertThat;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import dev.transitfeed.eventlog.records.ConsumerTimingSettingsRecord;
import io.confluent.kafka.schemaregistry.avro.AvroSchema;
import io.confluent.kafka.schemaregistry.client.CachedSchemaRegistryClient;
import io.confluent.kafka.schemaregistry.client.SchemaRegistryClient;
import java.io.IOException;
import java.net.ServerSocket;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.apache.kafka.clients.admin.Admin;
import org.apache.kafka.clients.admin.AdminClientConfig;
import org.apache.kafka.clients.admin.NewTopic;
import org.apache.kafka.clients.producer.KafkaProducer;
import org.apache.kafka.clients.producer.Producer;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.common.serialization.ByteArraySerializer;
import org.apache.kafka.common.serialization.StringSerializer;
import org.junit.jupiter.api.AutoClose;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.Network;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.kafka.KafkaContainer;
import org.testcontainers.utility.DockerImageName;

/** The consumer against a real broker and a real Schema Registry that is down, comes up and goes down again. */
class ReplayingConsumerIT {

    private static final String TOPIC = "hfp.stop-event.v1";
    private static final Duration PATIENCE = Duration.ofSeconds(60);
    private static final String KAFKA_ALIAS_ADDRESS = "kafka:19092";

    // Not console-server's ReportIntakeIT setup: here the registry starts late, on a port known before it does.
    @AutoClose
    private static final Network NETWORK = Network.newNetwork();

    @AutoClose
    private static final KafkaContainer KAFKA = new KafkaContainer(DockerImageName.parse(
                    "apache/kafka:4.3.2@sha256:852a0d49fc4e656b022e7f23785411802c9a088c78a7c5e39f33969de9c227a7")
            .asCompatibleSubstituteFor("apache/kafka"))
            .withNetwork(NETWORK)
            .withListener(KAFKA_ALIAS_ADDRESS);

    @AutoClose
    private static final GenericContainer<?> REGISTRY = new GenericContainer<>(DockerImageName.parse(
                    "confluentinc/cp-schema-registry:8.4.1@sha256:fbc6b579ae0df2a978871653f868f6a6c398ebb305e53745a7b36dd13b8adc87"))
            .withNetwork(NETWORK)
            .withExposedPorts(8081)
            .withEnv("SCHEMA_REGISTRY_KAFKASTORE_BOOTSTRAP_SERVERS", KAFKA_ALIAS_ADDRESS)
            .withEnv("SCHEMA_REGISTRY_HOST_NAME", "schema-registry")
            .withEnv("SCHEMA_REGISTRY_LISTENERS", "http://0.0.0.0:8081")
            // The _schemas topic defaults to replication factor 3 and cannot be created on one broker.
            .withEnv("SCHEMA_REGISTRY_KAFKASTORE_TOPIC_REPLICATION_FACTOR", "1")
            .withEnv("SCHEMA_REGISTRY_HEAP_OPTS", "-Xms128m -Xmx256m")
            .waitingFor(Wait.forHttp("/subjects").forPort(8081).forStatusCode(200).withStartupTimeout(PATIENCE));

    @Test
    void consumer_recordsPolledAfterRegistryWaits_waitsFromTheFirstBackoffAgain() throws Exception {
        KAFKA.start();
        createTopic();
        int registryPort = freePort();
        REGISTRY.setPortBindings(List.of(registryPort + ":8081"));
        String registryUrl = "http://127.0.0.1:" + registryPort;
        ListAppender<ILoggingEvent> log = new ListAppender<>();
        log.start();
        ((Logger) LoggerFactory.getLogger(ReplayingConsumer.class)).addAppender(log);
        // How many waits were logged when the first record arrived, read on the consumer thread.
        CompletableFuture<Integer> waitsBeforeTheRecord = new CompletableFuture<>();
        ReplayingConsumer consumer = new ReplayingConsumer(
                KAFKA.getBootstrapServers(),
                registryUrl,
                List.of(TOPIC),
                Duration.ofMinutes(3),
                false,
                new ConsumerTimingSettingsRecord(
                        Duration.ofMillis(100),
                        Duration.ofSeconds(30),
                        Duration.ofMillis(10),
                        Duration.ofMillis(80),
                        Duration.ofSeconds(30)),
                (record, isHistory) -> waitsBeforeTheRecord.complete(registryWaits(log).size()));
        try (Producer<String, byte[]> producer = new KafkaProducer<>(Map.of(
                ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, KAFKA.getBootstrapServers(),
                ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class,
                ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, ByteArraySerializer.class))) {
            // Registered while the registry is up; it keeps its schemas in Kafka, so they outlast its stop.
            REGISTRY.start();
            try (SchemaRegistryClient schemas = new CachedSchemaRegistryClient(registryUrl, 1)) {
                schemas.register(TOPIC + "-value", new AvroSchema("\"string\""));
            }
            REGISTRY.stop();
            // The wire format: magic byte, schema id 1, then an empty Avro string.
            send(producer, new byte[] {0, 0, 0, 0, 1, 0});
            consumer.start();
            assertThat(awaitRegistryWaits(log, 4)).startsWith("PT0.01S", "PT0.02S", "PT0.04S", "PT0.08S");
            REGISTRY.start();
            int before = waitsBeforeTheRecord.get(PATIENCE.toSeconds(), TimeUnit.SECONDS);
            REGISTRY.stop();

            // Schema id 2: the consumer holds no copy of it, so it has to ask the stopped registry.
            send(producer, new byte[] {0, 0, 0, 0, 2, 0});
            List<String> waits = awaitRegistryWaits(log, before + 1);

            assertThat(waits.get(before)).isEqualTo("PT0.01S");
        } finally {
            consumer.stop();
        }
    }

    private static void createTopic() throws Exception {
        try (Admin admin = Admin.create(Map.<String, Object>of(
                AdminClientConfig.BOOTSTRAP_SERVERS_CONFIG, KAFKA.getBootstrapServers()))) {
            admin.createTopics(List.of(new NewTopic(TOPIC, 1, (short) 1)))
                    .all()
                    .toCompletionStage()
                    .toCompletableFuture()
                    .get(PATIENCE.toSeconds(), TimeUnit.SECONDS);
        }
    }

    private static int freePort() throws IOException {
        try (ServerSocket socket = new ServerSocket(0)) {
            return socket.getLocalPort();
        }
    }

    private static void send(Producer<String, byte[]> producer, byte[] value) throws Exception {
        producer.send(new ProducerRecord<>(TOPIC, "0055/01015", value)).get(PATIENCE.toSeconds(), TimeUnit.SECONDS);
    }

    /** The waits the consumer has logged so far for the registry, in order. */
    private static List<String> registryWaits(ListAppender<ILoggingEvent> log) {
        // The appender adds on the consumer thread and holds its own monitor while it does.
        synchronized (log) {
            return log.list.stream()
                    .filter(event -> event.getMessage().startsWith("the schema registry did not answer"))
                    .map(event -> event.getArgumentArray()[3].toString())
                    .toList();
        }
    }

    private static List<String> awaitRegistryWaits(ListAppender<ILoggingEvent> log, int count)
            throws InterruptedException {
        // The registry client retries a refused lookup itself for a few seconds before the consumer sees it fail.
        long deadline = System.nanoTime() + PATIENCE.toNanos();
        List<String> waits = registryWaits(log);
        while (waits.size() < count && System.nanoTime() < deadline) {
            Thread.sleep(50);
            waits = registryWaits(log);
        }
        return waits;
    }
}
