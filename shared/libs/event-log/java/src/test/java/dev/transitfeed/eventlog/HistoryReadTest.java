package dev.transitfeed.eventlog;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.TopicPartition;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class HistoryReadTest {

    private static final String TOPIC = "hfp.vehicle-position.clean.v1";

    /** Built from the offset each partition ended at when the consumer started. */
    private final HistoryRead history = new HistoryRead(Map.of(new TopicPartition(TOPIC, 0), 10L));

    @ParameterizedTest(name = "partition {0} offset {1}: history {2}")
    @CsvSource({"0, 9, true", "0, 10, false", "1, 0, false"})
    void isHistory_record_isTrueOnlyBelowTheEndOffsetOfAKnownPartition(int partition, long offset, boolean expected) {
        ConsumerRecord<String, String> record = new ConsumerRecord<>(TOPIC, partition, offset, "0055/01216", "value");

        boolean isHistory = history.isHistory(record);

        assertThat(isHistory).isEqualTo(expected);
    }
}
