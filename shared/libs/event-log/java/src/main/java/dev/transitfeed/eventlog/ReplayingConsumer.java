package dev.transitfeed.eventlog;

import dev.transitfeed.eventlog.records.ConsumerTimingSettingsRecord;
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
import org.apache.kafka.common.serialization.StringDeserializer;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.SmartLifecycle;

/** Reads the Avro topics of an event log from a backlog window on and hands each record to a {@link RecordHandler}.
 *
 * <p>It assigns every partition and starts at a timestamp, the backlog window before now, with no
 * consumer group: it commits no progress. Records already on a topic at start are history; later
 * ones are live. A foreign or undecodable record is skipped; one the Schema Registry did not answer
 * for is read again. Runs on one dedicated platform thread, because the Kafka client blocks in poll.
 */
public class ReplayingConsumer implements SmartLifecycle {

    private static final Logger LOG = LoggerFactory.getLogger(ReplayingConsumer.class);

    private final String bootstrapServers;
    private final String schemaRegistryUrl;
    private final List<String> topics;
    private final Duration backlogWindow;
    private final boolean autoStartup;
    private final ConsumerTimingSettingsRecord timing;
    private final RecordHandler handler;
    private final CountDownLatch stopRequested = new CountDownLatch(1);
    private volatile boolean running;
    private volatile @Nullable Thread thread;
    private volatile @Nullable KafkaConsumer<String, SpecificRecord> consumer;
    /** The wait before the next read of a record the registry did not answer for; consumer thread only. */
    private final Backoff registryBackoff;

    public ReplayingConsumer(
            String bootstrapServers,
            String schemaRegistryUrl,
            List<String> topics,
            Duration backlogWindow,
            boolean autoStartup,
            ConsumerTimingSettingsRecord timing,
            RecordHandler handler) {
        this.bootstrapServers = bootstrapServers;
        this.schemaRegistryUrl = schemaRegistryUrl;
        this.topics = List.copyOf(topics);
        this.backlogWindow = backlogWindow;
        this.autoStartup = autoStartup;
        this.timing = timing;
        this.handler = handler;
        this.registryBackoff = new Backoff(timing.firstBackoff(), timing.longestBackoff());
    }

    static Map<String, Object> consumerProperties(String bootstrapServers, String schemaRegistryUrl) {
        return Map.of(
                ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrapServers,
                ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class,
                ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, KafkaAvroDeserializer.class,
                ConsumerConfig.ENABLE_AUTO_COMMIT_CONFIG, false,
                ConsumerConfig.ALLOW_AUTO_CREATE_TOPICS_CONFIG, false,
                KafkaAvroDeserializerConfig.SPECIFIC_AVRO_READER_CONFIG, true,
                AbstractKafkaSchemaSerDeConfig.SCHEMA_REGISTRY_URL_CONFIG, schemaRegistryUrl);
    }

    @Override
    public boolean isAutoStartup() {
        return autoStartup;
    }

    @Override
    public void start() {
        if (running) {
            return;
        }
        running = true;
        Thread consumerThread = Thread.ofPlatform().name("event-log-consumer").unstarted(this::run);
        consumerThread.setUncaughtExceptionHandler(
                (failed, failure) -> {
                    running = false;
                    LOG.error("the event-log consumer stopped on an unexpected failure", failure);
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
                    LOG.warn("the event-log consumer did not stop within {}", timing.stopWait());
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

    /**
     * Consumes until stopped.
     *
     * <p>A Kafka failure, such as a broker name that does not resolve yet when the pod starts, builds a
     * new consumer after a growing delay: a dead thread would leave the pod ready and reading nothing.
     * The new consumer replays the backlog window again.
     */
    private void run() {
        Backoff restartBackoff = new Backoff(timing.firstBackoff(), timing.longestBackoff());
        try {
            while (running) {
                try {
                    consume();
                } catch (WakeupException stopped) {
                    LOG.info("the event-log consumer was woken to stop");
                    return;
                } catch (KafkaException failure) {
                    Duration delay = restartBackoff.next();
                    LOG.error("the event-log consumer failed; trying again in {}", delay, failure);
                    if (waitForStop(delay)) {
                        return;
                    }
                }
            }
        } finally {
            running = false;
        }
    }

    private void consume() {
        try (KafkaConsumer<String, SpecificRecord> kafka =
                new KafkaConsumer<>(consumerProperties(bootstrapServers, schemaRegistryUrl))) {
            consumer = kafka;
            List<TopicPartition> partitions = awaitPartitions(kafka);
            if (partitions.isEmpty()) {
                return;
            }
            kafka.assign(partitions);
            handler.replayStarted();
            HistoryRead history = seekToBacklogStart(kafka, partitions);
            if (history.isRead()) {
                handler.replayFinished();
            }
            while (running) {
                pollOnce(kafka, history);
            }
        } finally {
            consumer = null;
        }
    }

    /**
     * Seeks every partition to the first record at or after now minus the backlog window, and to the
     * end where no record is that new. When Kafka cannot answer in time the consumer seeks past
     * all existing records and the backlog stays empty: missing history must not stop the live stream.
     */
    private HistoryRead seekToBacklogStart(KafkaConsumer<String, SpecificRecord> kafka, List<TopicPartition> partitions) {
        Instant startsAt = Instant.now().minus(backlogWindow);
        LOG.info(
                "consuming {} partition(s) of {} from {} (the backlog window of {} before now)",
                partitions.size(),
                topics,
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
            return HistoryRead.begin(kafka, partitions, timing.metadataTimeout());
        } catch (TimeoutException unanswered) {
            LOG.warn("no offsets for the backlog window within {}; consuming new records only, with no history", timing.metadataTimeout(), unanswered);
            kafka.seekToEnd(partitions);
            return HistoryRead.none();
        }
    }

    /** Waits, with a growing delay, until every topic exists; empty when stopped meanwhile. */
    private List<TopicPartition> awaitPartitions(KafkaConsumer<String, SpecificRecord> kafka) {
        Backoff partitionBackoff = new Backoff(timing.firstBackoff(), timing.longestBackoff());
        while (running) {
            Duration delay = partitionBackoff.next();
            List<TopicPartition> found = new ArrayList<>();
            boolean allExist = true;
            for (String topic : topics) {
                try {
                    List<PartitionInfo> partitions = kafka.partitionsFor(topic, timing.metadataTimeout());
                    if (partitions.isEmpty()) {
                        allExist = false;
                        LOG.info("topic {} does not exist yet; retrying in {}", topic, delay);
                    }
                    partitions.forEach(partition -> found.add(new TopicPartition(partition.topic(), partition.partition())));
                } catch (TimeoutException unreachable) {
                    allExist = false;
                    LOG.warn("no metadata for {} within {}; retrying in {}", topic, timing.metadataTimeout(), delay);
                }
            }
            if (allExist) {
                return found;
            }
            if (waitForStop(delay)) {
                break;
            }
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

    private void pollOnce(KafkaConsumer<String, SpecificRecord> kafka, HistoryRead history) {
        ConsumerRecords<String, SpecificRecord> records;
        try {
            records = kafka.poll(timing.pollTimeout());
        } catch (RecordDeserializationException undecodable) {
            TopicPartition where = undecodable.topicPartition();
            if (isRegistryUnreachable(undecodable)) {
                Duration delay = registryBackoff.next();
                LOG.warn("the schema registry did not answer; reading topic {} partition {} offset {} again in {}: {}",
                        where.topic(), where.partition(), undecodable.offset(), delay, String.valueOf(undecodable.getCause()));
                kafka.seek(where, undecodable.offset());
                // A stop ends the wait at once, and the loop around this call sees it.
                waitForStop(delay);
            } else {
                LOG.warn("skipping an undecodable record: topic {} partition {} offset {}", where.topic(), where.partition(), undecodable.offset(), undecodable);
                kafka.seek(where, undecodable.offset() + 1);
            }
            return;
        }
        registryBackoff.afterPoll(records.count());
        for (ConsumerRecord<String, SpecificRecord> record : records) {
            boolean isHistory = history.isHistory(record);
            if (handler.handle(record, isHistory) && isHistory) {
                history.counted();
            }
        }
        if (history.reportWhenCaughtUp(kafka)) {
            handler.replayFinished();
        }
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
}
