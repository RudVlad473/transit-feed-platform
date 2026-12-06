package dev.transitfeed.console.adapter.in.kafka;

import dev.transitfeed.events.CleanVehiclePosition;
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
final class HistoryBacklogRead {

    private static final Logger LOG = LoggerFactory.getLogger(HistoryBacklogRead.class);

    private final Map<TopicPartition, Long> endOffsets;
    private final Set<TopicPartition> unread;
    private final long startedNanos = System.nanoTime();
    private long replayed;

    HistoryBacklogRead(Map<TopicPartition, Long> endOffsets) {
        this.endOffsets = endOffsets;
        this.unread = new HashSet<>(endOffsets.keySet());
    }

    static HistoryBacklogRead none() {
        return new HistoryBacklogRead(Map.of());
    }

    /** Looks at where each partition now starts and ends; those with records in between have history. */
    static HistoryBacklogRead begin(KafkaConsumer<String, CleanVehiclePosition> kafka, List<TopicPartition> partitions, Duration timeout) {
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
        return new HistoryBacklogRead(withHistory);
    }

    boolean isHistory(ConsumerRecord<String, CleanVehiclePosition> record) {
        Long end = endOffsets.get(new TopicPartition(record.topic(), record.partition()));
        return end != null && record.offset() < end;
    }

    void counted() {
        replayed++;
    }

    void reportWhenCaughtUp(KafkaConsumer<String, CleanVehiclePosition> kafka) {
        if (unread.isEmpty()) {
            return;
        }
        unread.removeIf(partition -> kafka.position(partition) >= endOffsets.getOrDefault(partition, 0L));
        if (unread.isEmpty()) {
            LOG.info(
                    "replayed {} record(s) of history in {} ms",
                    replayed,
                    TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - startedNanos));
        }
    }
}
