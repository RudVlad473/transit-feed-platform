package dev.transitfeed.console.adapter.inbound.kafka;

import dev.transitfeed.console.application.port.inbound.HandlePositionReportPort;
import dev.transitfeed.console.application.port.inbound.HandleStopEventPort;
import dev.transitfeed.console.application.port.inbound.ObserveStageAgePort;
import dev.transitfeed.console.application.records.StageAgeReadingRecord;
import dev.transitfeed.console.config.records.ConsumerTimingSettingsRecord;
import dev.transitfeed.console.config.records.KafkaSettingsRecord;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.events.CleanVehiclePosition;
import dev.transitfeed.events.StopEvent;
import io.confluent.kafka.schemaregistry.client.rest.exceptions.RestClientException;
import io.confluent.kafka.serializers.AbstractKafkaSchemaSerDeConfig;
import io.confluent.kafka.serializers.KafkaAvroDeserializer;
import io.confluent.kafka.serializers.KafkaAvroDeserializerConfig;
import java.net.SocketException;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.apache.avro.specific.SpecificRecord;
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
import org.apache.kafka.common.record.TimestampType;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.SmartLifecycle;

/** Reads the Clean event log (never the raw topic) and the stop-event log and hands each record on.
 *
 * <p>It assigns every partition and starts at a timestamp, the backlog window before now, with no
 * consumer group: the gateway needs no committed progress. Records already on a topic at start are
 * history; later ones are live. A foreign or undecodable record is skipped; one the Schema Registry
 * did not answer for is read again. Runs on one dedicated platform thread, because the Kafka
 * client blocks in poll.
 */
public class VehicleReportConsumer implements SmartLifecycle {

    private static final Logger LOG = LoggerFactory.getLogger(VehicleReportConsumer.class);

    private final KafkaSettingsRecord settings;
    private final ConsumerTimingSettingsRecord timing;
    private final Duration backlogWindow;
    private final VehiclePositionMapper positionMapper = new VehiclePositionMapper();
    private final StopEventMapper stopEventMapper = new StopEventMapper();
    private final HandlePositionReportPort handlePositionReport;
    private final HandleStopEventPort handleStopEvent;
    private final ObserveStageAgePort observeStageAge;
    private final CountDownLatch stopRequested = new CountDownLatch(1);
    private volatile boolean running;
    private volatile @Nullable Thread thread;
    private volatile @Nullable KafkaConsumer<String, SpecificRecord> consumer;
    /** The wait before the next read of a record the registry did not answer for; consumer thread only. */
    private Duration registryBackoff;

    public VehicleReportConsumer(
            PlatformSettingsRecord settings,
            HandlePositionReportPort handlePositionReport,
            HandleStopEventPort handleStopEvent,
            ObserveStageAgePort observeStageAge) {
        this.settings = settings.kafka();
        this.timing = settings.consumerTiming();
        this.registryBackoff = timing.firstBackoff();
        this.backlogWindow = settings.backlog().window();
        this.handleStopEvent = handleStopEvent;
        this.handlePositionReport = handlePositionReport;
        this.observeStageAge = observeStageAge;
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
        Thread consumerThread = Thread.ofPlatform().name("vehicle-report-consumer").unstarted(this::run);
        consumerThread.setUncaughtExceptionHandler(
                (failed, failure) -> {
                    running = false;
                    LOG.error("the vehicle report consumer stopped on an unexpected failure", failure);
                });
        thread = consumerThread;
        consumerThread.start();
    }

    @Override
    public void stop() {
        running = false;
        stopRequested.countDown();
        KafkaConsumer<String, SpecificRecord> active = consumer;
        if (active != null) {
            active.wakeup();
        }
        Thread consumerThread = thread;
        if (consumerThread != null) {
            try {
                if (!consumerThread.join(timing.stopWait())) {
                    LOG.warn("the vehicle report consumer did not stop within {}", timing.stopWait());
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
        Duration backoff = timing.firstBackoff();
        try {
            while (running) {
                try {
                    consume();
                } catch (WakeupException stopped) {
                    LOG.info("the vehicle report consumer was woken to stop");
                    return;
                } catch (KafkaException failure) {
                    LOG.error("the vehicle report consumer failed; trying again in {}", backoff, failure);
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
        try (KafkaConsumer<String, SpecificRecord> kafka =
                new KafkaConsumer<>(consumerProperties(settings))) {
            consumer = kafka;
            List<TopicPartition> partitions = awaitPartitions(kafka);
            if (partitions.isEmpty()) {
                return;
            }
            kafka.assign(partitions);
            ReportHistoryRead replay = seekToBacklogStart(kafka, partitions);
            while (running) {
                pollOnce(kafka, replay);
            }
        } finally {
            consumer = null;
        }
    }

    private Duration longer(Duration backoff) {
        Duration doubled = backoff.multipliedBy(2);
        return doubled.compareTo(timing.longestBackoff()) > 0 ? timing.longestBackoff() : doubled;
    }

    /**
     * Seeks every partition to the first record at or after now minus the backlog window, and to the
     * end where no record is that new. When Kafka cannot answer in time the consumer seeks past
     * all existing records and the backlog stays empty: missing history must not stop the live stream.
     */
    private ReportHistoryRead seekToBacklogStart(KafkaConsumer<String, SpecificRecord> kafka, List<TopicPartition> partitions) {
        Instant startsAt = Instant.now().minus(backlogWindow);
        LOG.info(
                "consuming {} partition(s) of {} from {} (the backlog window of {} before now)",
                partitions.size(),
                topics(),
                startsAt,
                backlogWindow);
        Map<TopicPartition, Long> timestamps = new HashMap<>();
        for (TopicPartition partition : partitions) {
            timestamps.put(partition, startsAt.toEpochMilli());
        }
        try {
            Map<TopicPartition, OffsetAndTimestamp> found = kafka.offsetsForTimes(timestamps, timing.metadataTimeout());
            for (TopicPartition partition : partitions) {
                @Nullable OffsetAndTimestamp start = found.get(partition);
                if (start == null) {
                    kafka.seekToEnd(List.of(partition));
                } else {
                    kafka.seek(partition, start.offset());
                }
            }
            return ReportHistoryRead.begin(kafka, partitions, timing.metadataTimeout());
        } catch (TimeoutException unanswered) {
            LOG.warn("no offsets for the backlog window within {}; consuming new records only, with no history", timing.metadataTimeout(), unanswered);
            kafka.seekToEnd(partitions);
            return ReportHistoryRead.none();
        }
    }

    /** Waits, with a growing delay, until both topics exist; empty when stopped meanwhile. */
    private List<TopicPartition> awaitPartitions(KafkaConsumer<String, SpecificRecord> kafka) {
        Duration backoff = timing.firstBackoff();
        while (running) {
            List<TopicPartition> found = new ArrayList<>();
            boolean allExist = true;
            for (String topic : topics()) {
                try {
                    List<PartitionInfo> partitions = kafka.partitionsFor(topic, timing.metadataTimeout());
                    if (partitions.isEmpty()) {
                        allExist = false;
                        LOG.info("topic {} does not exist yet; retrying in {}", topic, backoff);
                    }
                    partitions.forEach(partition -> found.add(new TopicPartition(partition.topic(), partition.partition())));
                } catch (TimeoutException unreachable) {
                    allExist = false;
                    LOG.warn("no metadata for {} within {}; retrying in {}", topic, timing.metadataTimeout(), backoff);
                }
            }
            if (allExist) {
                return found;
            }
            if (waitForStop(backoff)) {
                break;
            }
            backoff = longer(backoff);
        }
        return List.of();
    }

    private List<String> topics() {
        return List.of(settings.vehiclePositionTopic(), settings.stopEventTopic());
    }

    private boolean waitForStop(Duration delay) {
        try {
            return stopRequested.await(delay.toMillis(), TimeUnit.MILLISECONDS);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            return true;
        }
    }

    private void pollOnce(KafkaConsumer<String, SpecificRecord> kafka, ReportHistoryRead replay) {
        ConsumerRecords<String, SpecificRecord> records;
        try {
            records = kafka.poll(timing.pollTimeout());
        } catch (RecordDeserializationException undecodable) {
            TopicPartition where = undecodable.topicPartition();
            if (isRegistryUnreachable(undecodable)) {
                LOG.warn("the schema registry did not answer; reading topic {} partition {} offset {} again in {}: {}",
                        where.topic(), where.partition(), undecodable.offset(), registryBackoff, String.valueOf(undecodable.getCause()));
                kafka.seek(where, undecodable.offset());
                // A stop ends the wait at once, and the loop around this call sees it.
                waitForStop(registryBackoff);
                registryBackoff = longer(registryBackoff);
            } else {
                LOG.warn("skipping an undecodable record: topic {} partition {} offset {}", where.topic(), where.partition(), undecodable.offset(), undecodable);
                kafka.seek(where, undecodable.offset() + 1);
            }
            return;
        }
        if (!records.isEmpty()) {
            registryBackoff = timing.firstBackoff();
        }
        dispatch(records, replay);
        replay.reportWhenCaughtUp(kafka);
    }

    /**
     * Whether the record was not decoded because the registry did not answer. Only these causes: a
     * truncated record fails with an IOException too, and reading it again would never end.
     */
    static boolean isRegistryUnreachable(Throwable failure) {
        for (@Nullable Throwable cause = failure; cause != null; cause = cause.getCause()) {
            if (cause instanceof SocketException
                    || cause instanceof SocketTimeoutException
                    || cause instanceof UnknownHostException
                    || (cause instanceof RestClientException answer && answer.getStatus() >= 500)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Maps each record by its value's type and hands it on. A live Position report is observed
     * first, so one with no coordinates still counts as an ingested report; a stop event is never
     * observed. A value of another type is skipped: the deserializer returns whatever the writer's
     * schema names.
     */
    void dispatch(Iterable<? extends ConsumerRecord<String, ?>> records, ReportHistoryRead replay) {
        for (ConsumerRecord<String, ?> record : records) {
            Object read = record.value();
            if (read == null) {
                continue;
            }
            OriginEnum origin = replay.isHistory(record) ? OriginEnum.HISTORY : OriginEnum.LIVE;
            if (read instanceof CleanVehiclePosition position) {
                if (origin == OriginEnum.LIVE) {
                    observe(record, position);
                }
                positionMapper.toDomain(position).ifPresent(report -> handlePositionReport.handle(report, origin));
            } else if (read instanceof StopEvent stop) {
                stopEventMapper.toDomain(stop).ifPresent(event -> handleStopEvent.handle(event, origin));
            } else {
                LOG.warn("skipping a record of another type: topic {} partition {} offset {} type {}",
                        record.topic(), record.partition(), record.offset(), read.getClass().getName());
                continue;
            }
            if (origin == OriginEnum.HISTORY) {
                replay.counted();
            }
        }
    }

    /** A failure of the metrics must not end the consumer thread, which would stop the live stream. */
    private void observe(ConsumerRecord<String, ?> record, CleanVehiclePosition position) {
        @Nullable Instant brokerAppendTime = record.timestampType() == TimestampType.LOG_APPEND_TIME && record.timestamp() >= 0
                ? Instant.ofEpochMilli(record.timestamp())
                : null;
        try {
            observeStageAge.observe(new StageAgeReadingRecord(position.getEventTime(), position.getIngestTime(), brokerAppendTime));
        } catch (RuntimeException failure) {
            LOG.warn("the stage age observer failed on topic {} partition {} offset {}; the record is still published",
                    record.topic(), record.partition(), record.offset(), failure);
        }
    }
}
