package dev.transitfeed.e2e;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Properties;
import java.util.concurrent.TimeUnit;
import org.apache.kafka.clients.admin.Admin;
import org.apache.kafka.clients.admin.AdminClientConfig;
import org.apache.kafka.clients.admin.NewTopic;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.Network;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.kafka.KafkaContainer;
import org.testcontainers.utility.DockerImageName;
import org.testcontainers.utility.MountableFile;
import tools.jackson.databind.JsonNode;

/**
 * The thin path as five real containers on one Docker network: Kafka 4.3.2, the Schema Registry, a
 * Mosquitto broker standing in for the HSL feed, and the two first-party images. One instance serves
 * every test class of the JVM; nothing in it is mocked.
 */
final class ThinPathStack {

    static final String TOPIC = "hfp.vehicle-position.v1";
    static final String SUBJECT = TOPIC + "-value";
    static final Duration PATIENCE = Duration.ofSeconds(60);
    static final Duration PUBLISH_INTERVAL = Duration.ofMillis(500);

    private static final String KAFKA_ALIAS_ADDRESS = "kafka:19092";
    private static final String REGISTRY_ALIAS_URL = "http://schema-registry:8081";
    private static final int PARTITIONS = 3;
    private static final String PROBE_OPERATOR = "0099";
    private static final String PROBE_VEHICLE = "09999";

    private static final Path REPO_ROOT = Path.of(System.getProperty("repo.root"));
    private static final Path SCHEMA_FILE = REPO_ROOT.resolve("schemas/VehiclePosition.avsc");

    // Tags and digests as resolved on 2026-11-25 (plan 01-03 for the first two; Mosquitto 2.0.23 is
    // the newest 2.0 release). Every third-party reference carries a digest (scripts/checks/check_image_digests.py).
    // Testcontainers keeps "apache/kafka:4.3.2" as the repository when a digest follows the tag, so its
    // compatibility check against "apache/kafka" fails unless the substitution is declared.
    private static final DockerImageName KAFKA_IMAGE = DockerImageName.parse(
                    "apache/kafka:4.3.2@sha256:852a0d49fc4e656b022e7f23785411802c9a088c78a7c5e39f33969de9c227a7")
            .asCompatibleSubstituteFor("apache/kafka");
    private static final DockerImageName REGISTRY_IMAGE = DockerImageName.parse(
            "confluentinc/cp-schema-registry:8.4.1@sha256:fbc6b579ae0df2a978871653f868f6a6c398ebb305e53745a7b36dd13b8adc87");
    private static final DockerImageName MOSQUITTO_IMAGE = DockerImageName.parse(
            "eclipse-mosquitto:2.0.23@sha256:6a332cc7a8dbe011cbc076180cbb76b37c6f0f55809682ea08e7980ef0112ad9");
    private static final DockerImageName CONSOLE_SERVER_IMAGE = DockerImageName.parse("console-server:dev");
    private static final DockerImageName INGEST_IMAGE = DockerImageName.parse("hfp-feed-ingest:dev");

    private static final HttpClient HTTP = HttpClient.newHttpClient();
    private static ThinPathStack running;

    private final Network network = Network.newNetwork();
    private final KafkaContainer kafka = new KafkaContainer(KAFKA_IMAGE)
            .withNetwork(network)
            .withNetworkAliases("kafka")
            .withListener(KAFKA_ALIAS_ADDRESS);
    private final GenericContainer<?> registry = new GenericContainer<>(REGISTRY_IMAGE)
            .withNetwork(network)
            .withNetworkAliases("schema-registry")
            .withExposedPorts(8081)
            .withEnv("SCHEMA_REGISTRY_KAFKASTORE_BOOTSTRAP_SERVERS", KAFKA_ALIAS_ADDRESS)
            .withEnv("SCHEMA_REGISTRY_HOST_NAME", "schema-registry")
            .withEnv("SCHEMA_REGISTRY_LISTENERS", "http://0.0.0.0:8081")
            // The _schemas topic defaults to replication factor 3 and cannot be created on one broker.
            .withEnv("SCHEMA_REGISTRY_KAFKASTORE_TOPIC_REPLICATION_FACTOR", "1")
            .withEnv("SCHEMA_REGISTRY_HEAP_OPTS", "-Xms128m -Xmx256m")
            .waitingFor(Wait.forHttp("/subjects").forPort(8081).forStatusCode(200).withStartupTimeout(PATIENCE));
    private final GenericContainer<?> mosquitto = new GenericContainer<>(MOSQUITTO_IMAGE)
            .withNetwork(network)
            .withNetworkAliases("mosquitto")
            .withExposedPorts(1883)
            .withCopyFileToContainer(
                    MountableFile.forClasspathResource("mosquitto.conf"), "/mosquitto/config/mosquitto.conf")
            .waitingFor(Wait.forLogMessage(".*mosquitto version .* running.*", 1));
    private final GenericContainer<?> console = new GenericContainer<>(CONSOLE_SERVER_IMAGE)
            .withNetwork(network)
            .withNetworkAliases("console-server")
            .withExposedPorts(8080)
            .withEnv("PLATFORM_KAFKA_BOOTSTRAP_SERVERS", KAFKA_ALIAS_ADDRESS)
            .withEnv("PLATFORM_KAFKA_SCHEMA_REGISTRY_URL", REGISTRY_ALIAS_URL)
            .withEnv("PLATFORM_CSP_EXTRA_ORIGINS", "")
            .waitingFor(Wait.forHttp("/actuator/health/readiness").forPort(8080).forStatusCode(200)
                    .withStartupTimeout(PATIENCE));
    private final GenericContainer<?> ingest = new GenericContainer<>(INGEST_IMAGE)
            .withNetwork(network)
            .withNetworkAliases("hfp-feed-ingest")
            .withExposedPorts(8080)
            .withEnv("MQTT_HOST", "mosquitto")
            .withEnv("MQTT_PORT", "1883")
            .withEnv("KAFKA_BOOTSTRAP_SERVERS", KAFKA_ALIAS_ADDRESS)
            .withEnv("SCHEMA_REGISTRY_URL", REGISTRY_ALIAS_URL)
            .waitingFor(Wait.forHttp("/healthz/ready").forPort(8080).forStatusCode(200).withStartupTimeout(PATIENCE));

    private int registeredSchemaId;

    private ThinPathStack() {}

    /** The one stack of this JVM, started on first use. */
    static synchronized ThinPathStack get() {
        if (running == null) {
            ThinPathStack stack = new ThinPathStack();
            Runtime.getRuntime().addShutdownHook(new Thread(stack::stop, "thin-path-stack-stop"));
            stack.start();
            running = stack;
        }
        return running;
    }

    private void start() {
        try {
            kafka.start();
            createTopic();
            registry.start();
            registeredSchemaId = registerSchemas();
            // The cluster start runs the same command on every start, so a second run must be harmless.
            int again = registerSchemas();
            if (again != registeredSchemaId) {
                throw new IllegalStateException(
                        "registering the same schema twice answered " + registeredSchemaId + " and " + again);
            }
            // EVT-05: a subject without its own mode, or a schema that breaks the baseline, stops the
            // run here, before any test method executes.
            runRegistryCommand("check-compat");
            mosquitto.start();
            console.start();
            ingest.start();
            waitUntilConsumerIsCurrent();
        } catch (RuntimeException failed) {
            stop();
            throw failed;
        }
    }

    private void stop() {
        saveLogs();
        for (GenericContainer<?> container : List.of(ingest, console, mosquitto, registry, kafka)) {
            container.stop();
        }
        network.close();
    }

    URI consoleUrl(String path) {
        return URI.create("http://" + console.getHost() + ":" + console.getMappedPort(8080) + path);
    }

    URI streamUrl() {
        return consoleUrl("/api/v1/vehicle-positions/stream");
    }

    /** The registry id the thin path's schema was registered under by manage_schema_registry.py. */
    int registeredSchemaId() {
        return registeredSchemaId;
    }

    TopicReader topicReader() {
        return new TopicReader(kafka.getBootstrapServers(), TOPIC, SCHEMA_FILE);
    }

    /** The HTTP status of the ingest's readiness endpoint, asked from the host. */
    int ingestReadinessStatus() {
        return statusOf(URI.create("http://" + ingest.getHost() + ":" + ingest.getMappedPort(8080) + "/healthz/ready"));
    }

    /** Publishes to the local Mosquitto; an empty payload is sent as a zero-length message. */
    void publish(String topic, String payload) {
        List<String> command = new java.util.ArrayList<>(List.of("mosquitto_pub", "-h", "localhost", "-t", topic));
        if (payload.isEmpty()) {
            command.add("-n");
        } else {
            command.addAll(List.of("-m", payload));
        }
        try {
            GenericContainer.ExecResult result = mosquitto.execInContainer(command.toArray(String[]::new));
            if (result.getExitCode() != 0) {
                throw new IllegalStateException("mosquitto_pub exited " + result.getExitCode() + ": " + result.getStderr());
            }
        } catch (IOException failed) {
            throw new IllegalStateException("could not run mosquitto_pub", failed);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("interrupted while publishing", interrupted);
        }
    }

    /**
     * Publishes the example every 500 ms until the stream carries an event for the vehicle in the
     * example's topic, and returns that event; fails after 60 seconds. The consumer starts at the end
     * of the topic, so a single early publish could be missed. Events of other vehicles, such as the
     * tail of an earlier test's publishing, are skipped; the stream's own record of them stays in
     * {@link SseClient#received()}.
     */
    SseClient.Event publishUntilSeen(SseClient stream, HslExample example, String vehicleNumber) {
        Instant deadline = Instant.now().plus(PATIENCE);
        while (Instant.now().isBefore(deadline)) {
            publish(example.topic(), example.payload());
            Instant pause = Instant.now().plus(PUBLISH_INTERVAL);
            while (Instant.now().isBefore(pause)) {
                Optional<SseClient.Event> event = stream.next(Duration.between(Instant.now(), pause));
                if (event.isPresent() && vehicleNumber.equals(vehicleOf(event.get()))) {
                    return event.get();
                }
            }
        }
        throw new AssertionError("no event for vehicle " + vehicleNumber + " within " + PATIENCE
                + "; events seen: " + stream.received());
    }

    static String vehicleOf(SseClient.Event event) {
        JsonNode data = HslExample.JSON.readTree(event.data());
        return data.has("vehicle_number") ? data.get("vehicle_number").asString() : "";
    }

    private void createTopic() {
        Properties settings = new Properties();
        settings.put(AdminClientConfig.BOOTSTRAP_SERVERS_CONFIG, kafka.getBootstrapServers());
        try (Admin admin = Admin.create(settings)) {
            admin.createTopics(List.of(new NewTopic(TOPIC, PARTITIONS, (short) 1))).all().get(30, TimeUnit.SECONDS);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("interrupted while creating " + TOPIC, interrupted);
        } catch (java.util.concurrent.ExecutionException | java.util.concurrent.TimeoutException failed) {
            throw new IllegalStateException("could not create " + TOPIC, failed);
        }
    }

    /**
     * Registers every subject recorded for phase 1 with its recorded compatibility mode, the command
     * the cluster start runs, and returns the id the registry gave {@link #SUBJECT}'s schema.
     */
    private int registerSchemas() {
        String output = runRegistryCommand("register-all");
        return output.lines()
                .filter(line -> line.startsWith(SUBJECT + " "))
                .map(line -> Integer.parseInt(line.substring(SUBJECT.length() + 1).strip()))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException(
                        "register-all printed no id for " + SUBJECT + ": " + output));
    }

    /**
     * Runs one subcommand of manage_schema_registry.py against the test registry, with the baseline
     * ref from SCHEMA_BASELINE_REF (HEAD when unset; CI sets the pull request's merge base).
     * Fails on a non-zero exit and returns the command's output.
     */
    private String runRegistryCommand(String subcommand) {
        String registryUrl = "http://" + registry.getHost() + ":" + registry.getMappedPort(8081);
        String baselineRef = Optional.ofNullable(System.getenv("SCHEMA_BASELINE_REF"))
                .filter(ref -> !ref.isBlank())
                .orElse("HEAD");
        ProcessBuilder command = new ProcessBuilder(
                "uv", "run", "scripts/cluster/manage_schema_registry.py", subcommand,
                "--registry-url", registryUrl,
                "--event-log", REPO_ROOT.resolve("contracts/event-log.json").toString(),
                "--repo-root", REPO_ROOT.toString(),
                "--baseline-ref", baselineRef)
                .directory(REPO_ROOT.toFile())
                .redirectErrorStream(true);
        try {
            Process process = command.start();
            String output = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8).strip();
            if (!process.waitFor(60, TimeUnit.SECONDS)) {
                process.destroyForcibly();
                throw new IllegalStateException("manage_schema_registry.py did not finish: " + output);
            }
            if (process.exitValue() != 0) {
                throw new IllegalStateException("manage_schema_registry.py exited " + process.exitValue() + ": " + output);
            }
            return output;
        } catch (IOException failed) {
            throw new IllegalStateException("could not run manage_schema_registry.py", failed);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("interrupted while registering the schema", interrupted);
        }
    }

    /**
     * The gateway's consumer starts at the end of the topic some time after readiness. Before any test
     * publishes, a probe vehicle is published until one event of it comes out of the stream, so the
     * consumer is known to be assigned and caught up.
     */
    private void waitUntilConsumerIsCurrent() {
        HslExample probe = HslExample.documentation().forVehicle(PROBE_OPERATOR, PROBE_VEHICLE);
        try (SseClient stream = new SseClient(streamUrl())) {
            publishUntilSeen(stream, probe, PROBE_VEHICLE);
        }
    }

    private static int statusOf(URI uri) {
        try {
            return HTTP.send(HttpRequest.newBuilder(uri).GET().build(), HttpResponse.BodyHandlers.discarding())
                    .statusCode();
        } catch (IOException failed) {
            throw new IllegalStateException("GET " + uri + " failed", failed);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("interrupted during GET " + uri, interrupted);
        }
    }

    /** With -Pe2eLogsDir=<dir>, keeps the log of every container, for reading what a run did. */
    private void saveLogs() {
        String directory = System.getProperty("e2e.logs.dir");
        if (directory == null) {
            return;
        }
        Map<String, GenericContainer<?>> containers = Map.of(
                "kafka", kafka, "schema-registry", registry, "mosquitto", mosquitto,
                "console-server", console, "hfp-feed-ingest", ingest);
        try {
            Files.createDirectories(Path.of(directory));
            for (Map.Entry<String, GenericContainer<?>> container : containers.entrySet()) {
                Files.writeString(Path.of(directory, container.getKey() + ".log"), container.getValue().getLogs());
            }
        } catch (IOException unwritable) {
            System.err.println("could not save container logs to " + directory + ": " + unwritable);
        }
    }
}
