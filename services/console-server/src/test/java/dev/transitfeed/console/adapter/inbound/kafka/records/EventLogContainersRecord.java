package dev.transitfeed.console.adapter.inbound.kafka.records;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import org.apache.kafka.clients.admin.Admin;
import org.apache.kafka.clients.admin.AdminClientConfig;
import org.apache.kafka.clients.admin.NewTopic;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.Network;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.kafka.KafkaContainer;
import org.testcontainers.utility.DockerImageName;

/** Kafka and the Schema Registry on one network, started with the topics a test asks for. */
public record EventLogContainersRecord(Network network, KafkaContainer kafka, GenericContainer<?> registry)
        implements AutoCloseable {

    private static final String KAFKA_ALIAS_ADDRESS = "kafka:19092";

    /** Each topic gets one partition. patience bounds the registry's start and the creation of the topics. */
    public static EventLogContainersRecord start(List<String> topics, Duration patience) {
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
                        .withStartupTimeout(patience));
        kafka.start();
        // The consumer waits for partitions and never creates a topic.
        try (Admin admin = Admin.create(Map.<String, Object>of(
                AdminClientConfig.BOOTSTRAP_SERVERS_CONFIG, kafka.getBootstrapServers()))) {
            admin.createTopics(topics.stream()
                            .map(topic -> new NewTopic(topic, 1, (short) 1))
                            .toList())
                    .all()
                    .toCompletionStage()
                    .toCompletableFuture()
                    .orTimeout(patience.toSeconds(), TimeUnit.SECONDS)
                    .join();
        }
        registry.start();
        return new EventLogContainersRecord(network, kafka, registry);
    }

    public String bootstrapServers() {
        return kafka.getBootstrapServers();
    }

    public String schemaRegistryUrl() {
        return "http://" + registry.getHost() + ":" + registry.getMappedPort(8081);
    }

    @Override
    public void close() {
        registry.stop();
        kafka.stop();
        network.close();
    }
}
