package dev.transitfeed.console.adapter.in.kafka;

import dev.transitfeed.console.application.port.in.HandlePositionReportPort;
import dev.transitfeed.console.config.records.KafkaSettingsRecord;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.events.CleanVehiclePosition;
import io.confluent.kafka.serializers.AbstractKafkaSchemaSerDeConfig;
import io.confluent.kafka.serializers.KafkaAvroDeserializer;
import io.confluent.kafka.serializers.KafkaAvroDeserializerConfig;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.consumer.ConsumerRecords;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.clients.consumer.OffsetAndTimestamp;
import org.apache.kafka.common.KafkaException;
import org.apache.kafka.common.PartitionInfo;
import org.apache.kafka.common.TopicPartition;
import org.apache.kafka.common.errors.RecordDeserializationException;
import org.apache.kafka.common.errors.TimeoutException;
import org.apache.kafka.common.errors.WakeupException;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.SmartLifecycle;

/** Reads the Clean event log, hfp.vehicle-position.clean.v1, maps each record and hands it on with its
 * {@link OriginEnum}. There is no fallback to the raw topic: an empty or absent Clean log means an empty
 * stream, never uncleaned reports.
 *
 * <p>It assigns every partition and starts at a timestamp, the backlog window before now, with no
 * consumer group: the gateway needs no committed progress. Records already on the topic at start are
 * history; later records are live. An undecodable record, or one of another type, is skipped, so one
 * foreign record does not stop the stream. Runs on one dedicated platform thread, because the Kafka
 * client blocks in poll.
 */
public class VehiclePositionConsumer implements SmartLifecycle {

    private static final Logger LOG = LoggerFactory.getLogger(VehiclePositionConsumer.class);

    private static final Duration POLL_TIMEOUT = Duration.ofMillis(500);
    private static final Duration METADATA_TIMEOUT = Duration.ofSeconds(5);
    private static final Duration FIRST_BACKOFF = Duration.ofMillis(500);
    private static final Duration LONGEST_BACKOFF = Duration.ofSeconds(10);
    private static final Duration STOP_WAIT = Duration.ofSeconds(10);

    private final KafkaSettingsRecord settings;
    private final Duration backlogWindow;
    private final VehiclePositionMapper mapper = new VehiclePositionMapper();
    private final HandlePositionReportPort handlePositionReport;
    private final StageAgeMetrics observer;
    private final CountDownLatch stopRequested = new CountDownLatch(1);
    private volatile boolean running;
    private volatile @Nullable Thread thread;
    private volatile @Nullable KafkaConsumer<String, CleanVehiclePosition> consumer;

    public VehiclePositionConsumer(
            PlatformSettingsRecord settings,
            HandlePositionReportPort handlePositionReport,
            StageAgeMetrics observer) {
        this.settings = settings.kafka();
        this.backlogWindow = settings.backlog().window();
        this.handlePositionReport = handlePositionReport;
        this.observer = observer;
    }

    static Map<String, Object> consumerProperties(KafkaSettingsRecord settings) {
        return Map.of(
                ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, settings.bootstrapServers(),
                ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class,
                ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, KafkaAvroDeserializer.class,
                ConsumerConfig.ENABLE_AUTO_COMMIT_CONFIG, false,
                ConsumerConfig.ALLOW_AUTO_CREATE_TOPICS_CONFIG, false,
                KafkaAvroDeserializerConfig.SPECIFIC_AVRO_READER_CONFIG, true,
                AbstractKafkaSchemaSerDeConfig.SCHEMA_REGISTRY_URL_CONFIG, settings.schemaRegistryUrl());
    }

    @Override
    public boolean isAutoStartup() {
        return settings.consumerAutoStart();
    }

    @Override
    public void start() {
        if (running) {
            return;
        }
        running = true;
        Thread consumerThread = Thread.ofPlatform().name("vehicle-position-consumer").unstarted(this::run);
        consumerThread.setUncaughtExceptionHandler(
                (failed, failure) -> {
                    running = false;
                    LOG.error("the vehicle position consumer stopped on an unexpected failure", failure);
                });
        thread = consumerThread;
        consumerThread.start();
    }

    @Override
    public void stop() {
        running = false;
        stopRequested.countDown();
        KafkaConsumer<String, CleanVehiclePosition> active = consumer;
        if (active != null) {
            active.wakeup();
        }
        Thread consumerThread = thread;
        if (consumerThread != null) {
            try {
                if (!consumerThread.join(STOP_WAIT)) {
                    LOG.warn("the vehicle position consumer did not stop within {}", STOP_WAIT);
                }
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
            }
        }
    }

    @Override
    public boolean isRunning() {
        return running;
    }

    /** Starts after the broadcaster and stops before it. */
    @Override
    public int getPhase() {
        return Integer.MAX_VALUE;
    }

    /**
     * Consumes until stopped. A Kafka failure, such as a broker name that does not resolve yet when
     * the pod starts, builds a new consumer after a growing delay: a dead thread would leave the pod
     * ready and serving an empty stream. The new consumer replays the backlog window again.
     */
    private void run() {
        Duration backoff = FIRST_BACKOFF;
        try {
            while (running) {
                try {
                    consume();
                } catch (WakeupException stopped) {
                    LOG.info("the vehicle position consumer was woken to stop");
                    return;
                } catch (KafkaException failure) {
                    LOG.error("the vehicle position consumer failed; trying again in {}", backoff, failure);
                    if (waitForStop(backoff)) {
                        return;
                    }
                    backoff = longer(backoff);
                }
            }
        } finally {
            running = false;
        }
    }

    private void consume() {
        try (KafkaConsumer<String, CleanVehiclePosition> kafka =
                new KafkaConsumer<>(consumerProperties(settings))) {
            consumer = kafka;
            List<TopicPartition> partitions = awaitPartitions(kafka);
            if (partitions.isEmpty()) {
                return;
            }
            kafka.assign(partitions);
            HistoryBacklogRead replay = seekToBacklogStart(kafka, partitions);
            while (running) {
                pollOnce(kafka, replay);
            }
        } finally {
            consumer = null;
        }
    }

    private static Duration longer(Duration backoff) {
        Duration doubled = backoff.multipliedBy(2);
        return doubled.compareTo(LONGEST_BACKOFF) > 0 ? LONGEST_BACKOFF : doubled;
    }

    /**
     * Seeks every partition to the first record at or after now minus the backlog window, and to the
     * end where no record is that new. When Kafka cannot answer in time the consumer seeks past
     * all existing records and the backlog stays empty: missing history must not stop the live stream.
     */
    private HistoryBacklogRead seekToBacklogStart(KafkaConsumer<String, CleanVehiclePosition> kafka, List<TopicPartition> partitions) {
        Instant startsAt = Instant.now().minus(backlogWindow);
        LOG.info(
                "consuming {} partition(s) of {} from {} (the backlog window of {} before now)",
                partitions.size(),
                settings.vehiclePositionTopic(),
                startsAt,
                backlogWindow);
        Map<TopicPartition, Long> timestamps = new HashMap<>();
        for (TopicPartition partition : partitions) {
            timestamps.put(partition, startsAt.toEpochMilli());
        }
        try {
            Map<TopicPartition, OffsetAndTimestamp> found = kafka.offsetsForTimes(timestamps, METADATA_TIMEOUT);
            for (TopicPartition partition : partitions) {
                @Nullable OffsetAndTimestamp start = found.get(partition);
                if (start == null) {
                    kafka.seekToEnd(List.of(partition));
                } else {
                    kafka.seek(partition, start.offset());
                }
            }
            return HistoryBacklogRead.begin(kafka, partitions, METADATA_TIMEOUT);
        } catch (TimeoutException unanswered) {
            LOG.warn("no offsets for the backlog window within {}; consuming new records only, with no history", METADATA_TIMEOUT, unanswered);
            kafka.seekToEnd(partitions);
            return HistoryBacklogRead.none();
        }
    }

    /** Waits, with a growing delay, until the topic exists; empty when stopped meanwhile. */
    private List<TopicPartition> awaitPartitions(KafkaConsumer<String, CleanVehiclePosition> kafka) {
        Duration backoff = FIRST_BACKOFF;
        while (running) {
            try {
                List<PartitionInfo> partitions = kafka.partitionsFor(settings.vehiclePositionTopic(), METADATA_TIMEOUT);
                if (!partitions.isEmpty()) {
                    return partitions.stream()
                            .map(partition -> new TopicPartition(partition.topic(), partition.partition()))
                            .toList();
                }
                LOG.info("topic {} does not exist yet; retrying in {}", settings.vehiclePositionTopic(), backoff);
            } catch (TimeoutException unreachable) {
                LOG.warn("no metadata for {} within {}; retrying in {}", settings.vehiclePositionTopic(), METADATA_TIMEOUT, backoff);
            }
            if (waitForStop(backoff)) {
                break;
            }
            backoff = longer(backoff);
        }
        return List.of();
    }

    private boolean waitForStop(Duration delay) {
        try {
            return stopRequested.await(delay.toMillis(), TimeUnit.MILLISECONDS);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            return true;
        }
    }

    private void pollOnce(KafkaConsumer<String, CleanVehiclePosition> kafka, HistoryBacklogRead replay) {
        ConsumerRecords<String, CleanVehiclePosition> records;
        try {
            records = kafka.poll(POLL_TIMEOUT);
        } catch (RecordDeserializationException poison) {
            TopicPartition where = poison.topicPartition();
            LOG.warn("skipping an undecodable record: topic {} partition {} offset {}", where.topic(), where.partition(), poison.offset(), poison);
            kafka.seek(where, poison.offset() + 1);
            return;
        }
        dispatch(records, replay);
        replay.reportWhenCaughtUp(kafka);
    }

    /**
     * Maps each record and hands it on; a live one is observed first, so one with no coordinates
     * still counts as an ingested report, and a record with no coordinates is skipped, history or
     * live. A value of another type is skipped: the deserializer returns whatever the writer's
     * schema names, whatever this consumer declares.
     */
    void dispatch(Iterable<ConsumerRecord<String, CleanVehiclePosition>> records, HistoryBacklogRead replay) {
        for (ConsumerRecord<String, CleanVehiclePosition> record : records) {
            // Read as Object: reading it as the declared type is itself the cast that fails.
            Object read = ((ConsumerRecord<?, ?>) record).value();
            if (read == null) {
                continue;
            }
            if (!(read instanceof CleanVehiclePosition value)) {
                LOG.warn("skipping a record of another type: topic {} partition {} offset {} type {}",
                        record.topic(), record.partition(), record.offset(), read.getClass().getName());
                continue;
            }
            if (replay.isHistory(record)) {
                replay.counted();
                mapper.toDomain(value).ifPresent(report -> handlePositionReport.handle(report, OriginEnum.HISTORY));
            } else {
                observe(record);
                mapper.toDomain(value).ifPresent(report -> handlePositionReport.handle(report, OriginEnum.LIVE));
            }
        }
    }

    /** A failure of the metrics must not end the consumer thread, which would stop the live stream. */
    private void observe(ConsumerRecord<String, CleanVehiclePosition> record) {
        try {
            observer.observeLive(record);
        } catch (RuntimeException failure) {
            LOG.warn("the stage age observer failed on topic {} partition {} offset {}; the record is still published",
                    record.topic(), record.partition(), record.offset(), failure);
        }
    }
}
