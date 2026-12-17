package dev.transitfeed.eventlog;

import org.apache.kafka.clients.consumer.ConsumerRecord;

/** What a service does with each record a {@link ReplayingConsumer} reads, on the consumer's own thread. */
@FunctionalInterface
public interface RecordHandler {

    /**
     * Takes one record; {@code isHistory} says it was on its topic when the consumer started. False
     * when the record was skipped: a skipped record is not counted as replayed history.
     */
    boolean handle(ConsumerRecord<String, ?> record, boolean isHistory);
}
