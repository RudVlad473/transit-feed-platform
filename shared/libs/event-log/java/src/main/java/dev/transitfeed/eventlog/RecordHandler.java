package dev.transitfeed.eventlog;

import org.apache.kafka.clients.consumer.ConsumerRecord;

/** What a service does with each record a {@link ReplayingConsumer} reads, on the consumer's own thread. */
@FunctionalInterface
public interface RecordHandler {

    /**
     * Takes one record; isHistory says it was on its topic when the consumer started. False when the
     * record was skipped: a skipped record is not counted as replayed history.
     */
    boolean handle(ConsumerRecord<String, ?> record, boolean isHistory);

    /**
     * A read of the history begins, on every new consumer: until {@link #replayFinished}, what earlier
     * calls gave may miss records.
     */
    default void replayStarted() {}

    /**
     * Every record of history that the last start found has been taken. Also called when that start
     * found none, or could not ask for any.
     */
    default void replayFinished() {}
}
