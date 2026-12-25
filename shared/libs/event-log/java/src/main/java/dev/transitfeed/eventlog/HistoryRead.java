package dev.transitfeed.eventlog;

import java.time.Duration;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.common.TopicPartition;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Tells history from live records: a record below its partition's end offset at start-up is
 * history. Logs once when the last history partition has been read.
 */
final class HistoryRead {

    private static final Logger LOG = LoggerFactory.getLogger(HistoryRead.class);

    private final Map<TopicPartition, Long> endOffsets;
    private final Set<TopicPartition> unread;
    private final long startedNanos = System.nanoTime();
    private long replayed;

    HistoryRead(Map<TopicPartition, Long> endOffsets) {
        this.endOffsets = endOffsets;
        this.unread = new HashSet<>(endOffsets.keySet());
    }

    static HistoryRead none() {
        return new HistoryRead(Map.of());
    }

    /** Looks at where each partition now starts and ends; those with records in between have history. */
    static HistoryRead begin(KafkaConsumer<?, ?> kafka, List<TopicPartition> partitions, Duration timeout) {
        Map<TopicPartition, Long> ends = kafka.endOffsets(partitions, timeout);
        Map<TopicPartition, Long> withHistory = new HashMap<>();
        for (TopicPartition partition : partitions) {
            long end = ends.getOrDefault(partition, 0L);
            if (kafka.position(partition, timeout) < end) {
                withHistory.put(partition, end);
            }
        }
        if (withHistory.isEmpty()) {
            LOG.info("no history to replay; consuming new records only");
        }
        return new HistoryRead(withHistory);
    }

    boolean isHistory(ConsumerRecord<?, ?> record) {
        Long end = endOffsets.get(new TopicPartition(record.topic(), record.partition()));
        return end != null && record.offset() < end;
    }

    void counted() {
        replayed++;
    }

    /** Whether every partition's history has been read; true from the start when there is none. */
    boolean isRead() {
        return unread.isEmpty();
    }

    /** True on the one call that finds the last partition with history read, which is also logged. */
    boolean reportWhenCaughtUp(KafkaConsumer<?, ?> kafka) {
        if (unread.isEmpty()) {
            return false;
        }
        unread.removeIf(partition -> kafka.position(partition) >= endOffsets.getOrDefault(partition, 0L));
        if (!unread.isEmpty()) {
            return false;
        }
        LOG.info(
                "replayed {} record(s) of history in {} ms",
                replayed,
                TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - startedNanos));
        return true;
    }
}
