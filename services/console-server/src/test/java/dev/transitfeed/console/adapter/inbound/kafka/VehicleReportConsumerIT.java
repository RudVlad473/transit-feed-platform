package dev.transitfeed.console.adapter.inbound.kafka;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.transitfeed.console.adapter.outbound.metrics.StageAgeMetrics;
import dev.transitfeed.console.application.service.ObserveStageAgeService;
import dev.transitfeed.console.config.records.ConsumerTimingSettingsRecord;
import dev.transitfeed.console.config.records.KafkaSettingsRecord;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.console.domain.records.PositionReportRecord;
import dev.transitfeed.console.testsupport.PushContractValidator;
import dev.transitfeed.console.testsupport.SseTestClient;
import dev.transitfeed.console.testsupport.SseTestClient.Frame;
import dev.transitfeed.console.testsupport.TcpForwarder;
import dev.transitfeed.events.CleanVehiclePosition;
import dev.transitfeed.events.StopEvent;
import dev.transitfeed.events.VehiclePosition;
import io.confluent.kafka.serializers.AbstractKafkaSchemaSerDeConfig;
import io.confluent.kafka.serializers.KafkaAvroDeserializer;
import io.confluent.kafka.serializers.KafkaAvroSerializer;
import io.confluent.kafka.serializers.subject.RecordNameStrategy;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.net.URI;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import org.apache.avro.specific.SpecificRecord;
import org.apache.kafka.clients.admin.Admin;
import org.apache.kafka.clients.admin.AdminClientConfig;
import org.apache.kafka.clients.admin.NewTopic;
import org.apache.kafka.clients.producer.KafkaProducer;
import org.apache.kafka.clients.producer.Producer;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.clients.producer.RecordMetadata;
import org.apache.kafka.common.serialization.ByteArraySerializer;
import org.apache.kafka.common.serialization.StringSerializer;
import org.junit.jupiter.api.AutoClose;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.Network;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.kafka.KafkaContainer;
import org.testcontainers.utility.DockerImageName;

/** Records go onto a real topic and the assertions read the browser stream.
 *
 * <p>Kafka and the Schema Registry are containers. The topic has one partition, so the consumer sees
 * the records in the order they were produced.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class VehicleReportConsumerIT {

    private static final String TOPIC = "hfp.vehicle-position.clean.v1";
    private static final String STOP_TOPIC = "hfp.stop-event.v1";
    private static final int RULE_VERSION = 1;
    private static final String PROBE_OPERATOR = "0099";
    private static final String PROBE_VEHICLE = "09999";
    private static final Duration PATIENCE = Duration.ofSeconds(60);
    private static final Duration BROKER_WAIT = Duration.ofSeconds(15);
    private static final Duration PROBE_INTERVAL = Duration.ofMillis(500);
    private static final String OUTAGE_TOPIC = "outage.vehicle-position.clean.v1";
    private static final String OUTAGE_STOP_TOPIC = "outage.stop-event.v1";
    private static final String WAIT_TOPIC = "registry-wait.vehicle-position.clean.v1";
    private static final String WAIT_STOP_TOPIC = "registry-wait.stop-event.v1";
    private static final ObjectMapper JSON = new ObjectMapper();

    // Closed by JUnit after Spring's own after-all callback has closed the context.
    @AutoClose
    private static final EventLog EVENT_LOG = EventLog.start();

    @AutoClose
    private final Producer<String, CleanVehiclePosition> producer =
            new KafkaProducer<>(Map.of(
                    ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, EVENT_LOG.bootstrapServers(),
                    ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class,
                    ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, KafkaAvroSerializer.class,
                    AbstractKafkaSchemaSerDeConfig.SCHEMA_REGISTRY_URL_CONFIG, EVENT_LOG.schemaRegistryUrl()));

    @LocalServerPort private int port;

    @Autowired private PlatformSettingsRecord settings;

    @DynamicPropertySource
    static void eventLog(DynamicPropertyRegistry registry) {
        registry.add("platform.kafka.bootstrap-servers", EVENT_LOG::bootstrapServers);
        registry.add("platform.kafka.schema-registry-url", EVENT_LOG::schemaRegistryUrl);
        registry.add("platform.kafka.consumer-auto-start", () -> "true");
    }

    /**
     * The consumer is assigned some time after the context is up, and only what it reads from then on
     * is pushed. A probe vehicle is published until the stream carries it.
     */
    @BeforeEach
    void waitUntilTheConsumerIsCurrent() throws Exception {
        try (SseTestClient stream = SseTestClient.open(port);
                ScheduledExecutorService republisher = Executors.newSingleThreadScheduledExecutor()) {
            ScheduledFuture<?> probing = republisher.scheduleWithFixedDelay(
                    () -> produce(report(PROBE_OPERATOR, PROBE_VEHICLE).build()),
                    0,
                    PROBE_INTERVAL.toMillis(),
                    TimeUnit.MILLISECONDS);
            stream.awaitFrame(frame -> isPositionOf(frame, PROBE_VEHICLE), PATIENCE);
            probing.cancel(false);
        }
    }

    @Test
    void record_onTheTopic_arrivesAsSchemaValidVehiclePositionEvent() throws Exception {
        try (SseTestClient stream = SseTestClient.open(port)) {
            produce(report("0055", "01216").setDelaySeconds(57).build());

            Frame frame = stream.awaitFrame(
                    candidate -> candidate.event().equals("vehicle-position")
                            && !isPositionOf(candidate, PROBE_VEHICLE),
                    BROKER_WAIT);

            assertThat(PushContractValidator.violations(frame.data())).isEmpty();
            JsonNode data = JSON.readTree(frame.data());
            assertThat(data.get("operator_id").asText()).isEqualTo("0055");
            assertThat(data.get("vehicle_number").asText()).isEqualTo("01216");
            assertThat(data.get("mode").asText()).isEqualTo("bus");
            assertThat(data.get("latitude").asDouble()).isEqualTo(60.1699);
            assertThat(data.get("longitude").asDouble()).isEqualTo(24.9384);
            assertThat(data.get("delay_seconds").asInt()).isEqualTo(57);
        }
    }

    @Test
    void record_withoutCoordinates_isNotPushedWhileTheFollowingOneIs() throws Exception {
        List<Frame> received = new ArrayList<>();
        try (SseTestClient stream = SseTestClient.open(port)) {
            produce(report("0055", "01002").setLatitude(null).setLongitude(null).build());
            produce(report("0055", "01003").build());

            stream.awaitFrame(
                    candidate -> {
                        received.add(candidate);
                        return isPositionOf(candidate, "01003");
                    },
                    BROKER_WAIT);
        }

        assertThat(received).noneMatch(frame -> frame.data().contains("\"01002\""));
    }

    @Test
    void record_afterForeignBytes_isStillPushed() throws Exception {
        byte[] withoutMagicByte = "not an event".getBytes(StandardCharsets.UTF_8);
        // The magic byte 0, a schema id the registry never gave out, and four bytes of body.
        byte[] unknownSchemaId = ByteBuffer.allocate(9).put((byte) 0).putInt(Integer.MAX_VALUE).putInt(0).array();
        try (SseTestClient stream = SseTestClient.open(port);
                Producer<String, byte[]> foreign = new KafkaProducer<>(Map.of(
                        ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, EVENT_LOG.bootstrapServers(),
                        ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class,
                        ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, ByteArraySerializer.class))) {
            for (byte[] value : List.of(withoutMagicByte, unknownSchemaId)) {
                Future<RecordMetadata> sent = foreign.send(new ProducerRecord<>(TOPIC, "foreign", value));
                foreign.flush();
                sent.resultNow();
            }
            produce(report("0055", "01005").build());

            Frame frame = stream.awaitFrame(candidate -> isPositionOf(candidate, "01005"), BROKER_WAIT);

            assertThat(PushContractValidator.violations(frame.data())).isEmpty();
        }
    }

    @Test
    void truncatedRecord_followedByAValidOne_isSkippedAndTheValidOneIsPushed() throws Exception {
        byte[] whole;
        try (KafkaAvroSerializer serializer = new KafkaAvroSerializer()) {
            serializer.configure(
                    Map.of(AbstractKafkaSchemaSerDeConfig.SCHEMA_REGISTRY_URL_CONFIG, EVENT_LOG.schemaRegistryUrl()), false);
            whole = serializer.serialize(TOPIC, report("0055", "01013").build());
        }
        // The magic byte, the schema id and the start of a body that ends inside its first field.
        byte[] cutShort = Arrays.copyOf(whole, 9);
        try (SseTestClient stream = SseTestClient.open(port);
                Producer<String, byte[]> foreign = new KafkaProducer<>(Map.of(
                        ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, EVENT_LOG.bootstrapServers(),
                        ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class,
                        ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, ByteArraySerializer.class))) {
            Future<RecordMetadata> sent = foreign.send(new ProducerRecord<>(TOPIC, "0055/01013", cutShort));
            foreign.flush();
            sent.resultNow();
            produce(report("0055", "01014").build());

            Frame frame = stream.awaitFrame(candidate -> isPositionOf(candidate, "01014"), BROKER_WAIT);

            assertThat(PushContractValidator.violations(frame.data())).isEmpty();
        }
    }

    @Test
    void record_afterOneOfAnotherSchema_isStillPushed() throws Exception {
        StopEvent arrival = StopEvent.newBuilder()
                .setEventType("ARR")
                .setOperatorId("0055")
                .setVehicleNumber("01006")
                .setMode("bus")
                .setStopId("1020453")
                .setEventTime(Instant.parse("2026-12-03T10:00:00Z"))
                .setIngestTime(Instant.parse("2026-12-03T10:00:01Z"))
                .build();
        try (SseTestClient stream = SseTestClient.open(port)) {
            produceOfAnotherSchema("0055/01006", arrival);
            produce(report("0055", "01007").build());

            Frame frame = stream.awaitFrame(candidate -> isPositionOf(candidate, "01007"), BROKER_WAIT);

            assertThat(PushContractValidator.violations(frame.data())).isEmpty();
        }
    }

    /** A report that never went through the processor must not reach the browser. */
    @Test
    void record_ofTheRawSchemaOnTheCleanTopic_isNotPushedWhileTheFollowingCleanOneIs() throws Exception {
        VehiclePosition uncleaned = VehiclePosition.newBuilder()
                .setOperatorId("0055")
                .setVehicleNumber("01009")
                .setMode("bus")
                .setLatitude(60.1699)
                .setLongitude(24.9384)
                .setEventTime(Instant.parse("2026-12-03T10:00:00Z"))
                .setIngestTime(Instant.parse("2026-12-03T10:00:01Z"))
                .build();
        List<Frame> received = new ArrayList<>();
        try (SseTestClient stream = SseTestClient.open(port)) {
            produceOfAnotherSchema("0055/01009", uncleaned);
            produce(report("0055", "01010").build());

            stream.awaitFrame(
                    candidate -> {
                        received.add(candidate);
                        return isPositionOf(candidate, "01010");
                    },
                    BROKER_WAIT);
        }

        assertThat(received).noneMatch(frame -> frame.data().contains("\"01009\""));
    }

    @Test
    void consumer_startingOverARecordAlreadyOnTheTopic_handsItOnAsHistory() throws Exception {
        produce(report("0055", "01008").build());
        BlockingQueue<OriginEnum> handedOn = new LinkedBlockingQueue<>();
        VehicleReportConsumer starting = new VehicleReportConsumer(
                settings,
                (report, origin) -> {
                    if (report.vehicleId().vehicleNumber().equals("01008")) {
                        handedOn.add(origin);
                    }
                },
                (event, origin) -> {},
                new ObserveStageAgeService(new StageAgeMetrics(new SimpleMeterRegistry())));

        starting.start();

        try {
            assertThat(handedOn.poll(BROKER_WAIT.toSeconds(), TimeUnit.SECONDS)).isEqualTo(OriginEnum.HISTORY);
        } finally {
            starting.stop();
        }
    }

    // The consumer under test is new, so it holds no schema yet: a schema already read is not asked for again.
    // Its topics hold only this case's record, so the record it fails on during the outage is that one.
    @ExtendWith(OutputCaptureExtension.class)
    @Test
    void record_whileTheRegistryRefusesConnections_isPushedOnceItAnswers(CapturedOutput output) throws Exception {
        BlockingQueue<PositionReportRecord> handedOn = new LinkedBlockingQueue<>();
        URI registry = URI.create(EVENT_LOG.schemaRegistryUrl());
        try (TcpForwarder forwarder = new TcpForwarder(registry.getHost(), registry.getPort())) {
            VehicleReportConsumer cutOff = new VehicleReportConsumer(
                    settingsReading(
                            "http://127.0.0.1:" + forwarder.port(),
                            OUTAGE_TOPIC,
                            OUTAGE_STOP_TOPIC,
                            settings.consumerTiming()),
                    (report, origin) -> handedOn.add(report),
                    (event, origin) -> {},
                    new ObserveStageAgeService(new StageAgeMetrics(new SimpleMeterRegistry())));
            produce(OUTAGE_TOPIC, report("0055", "01012").build());
            cutOff.start();
            try {
                awaitOutput(output, "topic " + OUTAGE_TOPIC + " partition 0 offset 0");
                assertThat(handedOn).isEmpty();

                forwarder.open();

                PositionReportRecord received = handedOn.poll(BROKER_WAIT.toSeconds(), TimeUnit.SECONDS);
                assertThat(received).isNotNull();
                assertThat(received.vehicleId().vehicleNumber()).isEqualTo("01012");
                assertThat(received.latitude()).isEqualTo(60.1699);
                assertThat(received.longitude()).isEqualTo(24.9384);
            } finally {
                cutOff.stop();
            }
        }
    }

    // The stop and start builds a new Kafka consumer, which polls empty until its first fetch arrives. A plain
    // outage gives no empty poll: Kafka 4.3.2 keeps the record that failed and decodes it again after the seek.
    // Not run here: the new consumer built after a Kafka failure.
    @ExtendWith(OutputCaptureExtension.class)
    @Test
    void pollOnce_registryRefusingConnections_doublesTheWaitAndKeepsItAcrossEmptyPolls(CapturedOutput output)
            throws Exception {
        URI registry = URI.create(EVENT_LOG.schemaRegistryUrl());
        try (TcpForwarder forwarder = new TcpForwarder(registry.getHost(), registry.getPort())) {
            ConsumerTimingSettingsRecord shortWaits = new ConsumerTimingSettingsRecord(
                    Duration.ofMillis(1),
                    settings.consumerTiming().metadataTimeout(),
                    Duration.ofMillis(10),
                    Duration.ofMillis(80),
                    settings.consumerTiming().stopWait());
            VehicleReportConsumer cutOff = new VehicleReportConsumer(
                    settingsReading(
                            "http://127.0.0.1:" + forwarder.port(), WAIT_TOPIC, WAIT_STOP_TOPIC, shortWaits),
                    (report, origin) -> {},
                    (event, origin) -> {},
                    new ObserveStageAgeService(new StageAgeMetrics(new SimpleMeterRegistry())));
            produce(WAIT_TOPIC, report("0055", "01015").build());
            cutOff.start();
            try {
                awaitRegistryWaits(output, 2);
            } finally {
                cutOff.stop();
            }
            // With all five waits logged before the restart, the case would not reach a new consumer.
            assertThat(awaitRegistryWaits(output, 2)).hasSizeBetween(2, 4);

            List<String> waits;
            cutOff.start();
            try {
                waits = awaitRegistryWaits(output, 5);
            } finally {
                cutOff.stop();
            }

            assertThat(waits).startsWith("PT0.01S", "PT0.02S", "PT0.04S", "PT0.08S", "PT0.08S");
        }
    }

    @Test
    void arrivalAtAPassengerStop_onTheStopEventTopic_arrivesAsSchemaValidVehicleHaltEvent() throws Exception {
        StopEvent arrival = StopEvent.newBuilder()
                .setEventType("ARS")
                .setOperatorId("0055")
                .setVehicleNumber("01011")
                .setMode("tram")
                .setStopId("1020453")
                .setLatitude(60.17)
                .setLongitude(24.94)
                .setEventTime(Instant.parse("2026-12-03T10:00:00Z"))
                .setIngestTime(Instant.parse("2026-12-03T10:00:01Z"))
                .build();
        try (SseTestClient stream = SseTestClient.open(port);
                Producer<String, StopEvent> stopEvents = new KafkaProducer<>(Map.of(
                        ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, EVENT_LOG.bootstrapServers(),
                        ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class,
                        ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, KafkaAvroSerializer.class,
                        AbstractKafkaSchemaSerDeConfig.SCHEMA_REGISTRY_URL_CONFIG, EVENT_LOG.schemaRegistryUrl()))) {
            Future<RecordMetadata> sent = stopEvents.send(new ProducerRecord<>(STOP_TOPIC, "0055/01011", arrival));
            stopEvents.flush();
            sent.resultNow();

            Frame frame = stream.awaitFrame(candidate -> candidate.event().equals("vehicle-halt"), BROKER_WAIT);

            assertThat(PushContractValidator.haltViolations(frame.data())).isEmpty();
            JsonNode data = JSON.readTree(frame.data());
            assertThat(data.get("operator_id").asText()).isEqualTo("0055");
            assertThat(data.get("vehicle_number").asText()).isEqualTo("01011");
            assertThat(data.get("halted").asBoolean()).isTrue();
            assertThat(data.get("latitude").asDouble()).isEqualTo(60.17);
            assertThat(data.get("longitude").asDouble()).isEqualTo(24.94);
        }
    }

    @Test
    void consumerProperties_avroBytes_deserializeToTheGeneratedVehiclePosition() {
        CleanVehiclePosition record = new CleanVehiclePosition(
                "0055", "01216", null, "bus", "2550", "55", 1, null, null, null, null,
                Instant.parse("2026-11-25T10:00:00Z"), Instant.parse("2026-11-25T10:00:01.250Z"),
                60.1699, 24.9384, 90, 5.5, null, 1);
        Map<String, Object> consumerProperties = VehicleReportConsumer.consumerProperties(settings.kafka());

        try (KafkaAvroSerializer serializer = new KafkaAvroSerializer();
                KafkaAvroDeserializer deserializer = new KafkaAvroDeserializer()) {
            serializer.configure(
                    Map.of(AbstractKafkaSchemaSerDeConfig.SCHEMA_REGISTRY_URL_CONFIG, EVENT_LOG.schemaRegistryUrl()), false);
            deserializer.configure(consumerProperties, false);

            Object decoded = deserializer.deserialize(TOPIC, serializer.serialize(TOPIC, record));

            assertThat(decoded).isInstanceOf(CleanVehiclePosition.class).isEqualTo(record);
        }
    }

    private static void awaitOutput(CapturedOutput output, String part) throws InterruptedException {
        long deadline = System.nanoTime() + BROKER_WAIT.toNanos();
        while (!output.toString().contains(part) && System.nanoTime() < deadline) {
            Thread.sleep(50);
        }
        assertThat(output.toString()).contains(part);
    }

    /** The waits the consumer has logged so far for the record on {@code WAIT_TOPIC}, once there are {@code count}. */
    private static List<String> awaitRegistryWaits(CapturedOutput output, int count) throws InterruptedException {
        String beforeTheWait = "reading topic " + WAIT_TOPIC + " partition 0 offset 0 again in ";
        // The registry client retries a refused lookup itself for a few seconds before the consumer sees it fail.
        long deadline = System.nanoTime() + PATIENCE.toNanos();
        while (true) {
            List<String> waits = output.toString().lines()
                    .filter(line -> line.contains(beforeTheWait))
                    .map(line -> line.substring(line.indexOf(beforeTheWait) + beforeTheWait.length()).split(":", 2)[0])
                    .toList();
            if (waits.size() >= count || System.nanoTime() >= deadline) {
                return waits;
            }
            Thread.sleep(50);
        }
    }

    private PlatformSettingsRecord settingsReading(
            String schemaRegistryUrl,
            String positionTopic,
            String stopEventTopic,
            ConsumerTimingSettingsRecord timing) {
        KafkaSettingsRecord kafka = settings.kafka();
        return new PlatformSettingsRecord(
                new KafkaSettingsRecord(
                        kafka.bootstrapServers(),
                        schemaRegistryUrl,
                        positionTopic,
                        stopEventTopic,
                        kafka.consumerAutoStart()),
                settings.stream(),
                settings.backlog(),
                settings.stopEvent(),
                timing,
                settings.clientAssetsDir(),
                settings.csp());
    }

    private static CleanVehiclePosition.Builder report(String operatorId, String vehicleNumber) {
        return CleanVehiclePosition.newBuilder()
                .setOperatorId(operatorId)
                .setVehicleNumber(vehicleNumber)
                .setMode("bus")
                .setLatitude(60.1699)
                .setLongitude(24.9384)
                .setEventTime(Instant.parse("2026-12-03T10:00:00Z"))
                .setIngestTime(Instant.parse("2026-12-03T10:00:01Z"))
                .setRuleVersion(RULE_VERSION);
    }

    private void produce(CleanVehiclePosition value) {
        produce(TOPIC, value);
    }

    private void produce(String topic, CleanVehiclePosition value) {
        String key = value.getOperatorId() + "/" + value.getVehicleNumber();
        Future<RecordMetadata> sent = producer.send(new ProducerRecord<>(topic, key, value));
        producer.flush();
        sent.resultNow();
    }

    /**
     * Sends a record whose schema is not the topic's. The record-name subject is used because under
     * the topic's own subject the registry refuses a second record.
     */
    private static void produceOfAnotherSchema(String key, SpecificRecord value) {
        try (Producer<String, SpecificRecord> other = new KafkaProducer<>(Map.of(
                ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, EVENT_LOG.bootstrapServers(),
                ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class,
                ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, KafkaAvroSerializer.class,
                AbstractKafkaSchemaSerDeConfig.VALUE_SUBJECT_NAME_STRATEGY, RecordNameStrategy.class,
                AbstractKafkaSchemaSerDeConfig.SCHEMA_REGISTRY_URL_CONFIG, EVENT_LOG.schemaRegistryUrl()))) {
            Future<RecordMetadata> sent = other.send(new ProducerRecord<>(TOPIC, key, value));
            other.flush();
            sent.resultNow();
        }
    }

    private static boolean isPositionOf(Frame frame, String vehicleNumber) {
        return frame.event().equals("vehicle-position")
                && frame.data().contains("\"" + vehicleNumber + "\"");
    }

    /** Kafka and the Schema Registry on one network, started before the Spring context. */
    private record EventLog(Network network, KafkaContainer kafka, GenericContainer<?> registry)
            implements AutoCloseable {

        private static final String KAFKA_ALIAS_ADDRESS = "kafka:19092";

        static EventLog start() {
            Network network = Network.newNetwork();
            // Testcontainers keeps "apache/kafka:4.3.2" as the repository when a digest follows the
            // tag, so its compatibility check fails unless the substitution is declared.
            KafkaContainer kafka = new KafkaContainer(DockerImageName.parse(
                                    "apache/kafka:4.3.2@sha256:852a0d49fc4e656b022e7f23785411802c9a088c78a7c5e39f33969de9c227a7")
                            .asCompatibleSubstituteFor("apache/kafka"))
                    .withNetwork(network)
                    .withNetworkAliases("kafka")
                    .withListener(KAFKA_ALIAS_ADDRESS);
            GenericContainer<?> registry = new GenericContainer<>(DockerImageName.parse(
                            "confluentinc/cp-schema-registry:8.4.1@sha256:fbc6b579ae0df2a978871653f868f6a6c398ebb305e53745a7b36dd13b8adc87"))
                    .withNetwork(network)
                    .withExposedPorts(8081)
                    .withEnv("SCHEMA_REGISTRY_KAFKASTORE_BOOTSTRAP_SERVERS", KAFKA_ALIAS_ADDRESS)
                    .withEnv("SCHEMA_REGISTRY_HOST_NAME", "schema-registry")
                    .withEnv("SCHEMA_REGISTRY_LISTENERS", "http://0.0.0.0:8081")
                    // The _schemas topic defaults to replication factor 3 and cannot be created on one broker.
                    .withEnv("SCHEMA_REGISTRY_KAFKASTORE_TOPIC_REPLICATION_FACTOR", "1")
                    .withEnv("SCHEMA_REGISTRY_HEAP_OPTS", "-Xms128m -Xmx256m")
                    .waitingFor(Wait.forHttp("/subjects").forPort(8081).forStatusCode(200)
                            .withStartupTimeout(PATIENCE));
            kafka.start();
            // The consumer waits for partitions and never creates a topic.
            try (Admin admin = Admin.create(Map.<String, Object>of(
                    AdminClientConfig.BOOTSTRAP_SERVERS_CONFIG, kafka.getBootstrapServers()))) {
                admin.createTopics(Stream.of(
                                        TOPIC, STOP_TOPIC, OUTAGE_TOPIC, OUTAGE_STOP_TOPIC, WAIT_TOPIC, WAIT_STOP_TOPIC)
                                .map(topic -> new NewTopic(topic, 1, (short) 1))
                                .toList())
                        .all()
                        .toCompletionStage()
                        .toCompletableFuture()
                        .orTimeout(PATIENCE.toSeconds(), TimeUnit.SECONDS)
                        .join();
            }
            registry.start();
            return new EventLog(network, kafka, registry);
        }

        String bootstrapServers() {
            return kafka.getBootstrapServers();
        }

        String schemaRegistryUrl() {
            return "http://" + registry.getHost() + ":" + registry.getMappedPort(8081);
        }

        @Override
        public void close() {
            registry.stop();
            kafka.stop();
            network.close();
        }
    }
}
