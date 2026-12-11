package dev.transitfeed.console.adapter.inbound.kafka;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.config.records.KafkaSettingsRecord;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import dev.transitfeed.events.CleanVehiclePosition;
import io.confluent.kafka.serializers.AbstractKafkaSchemaSerDeConfig;
import io.confluent.kafka.serializers.KafkaAvroDeserializer;
import io.confluent.kafka.serializers.KafkaAvroSerializer;
import java.time.Instant;
import java.util.Map;
import org.junit.jupiter.api.Test;

/**
 * The consumer's own client settings, run through the Confluent deserializer against the registry's
 * in-memory mock: what comes out must be the generated record, never a GenericRecord. The Kafka hop
 * against a real broker is covered by VehicleReportConsumerIT.
 */
class VehiclePositionDeserializationTest {

    private static final String TOPIC = "hfp.vehicle-position.clean.v1";
    private static final String MOCK_REGISTRY = "mock://console-server-deserialization-test";

    @Test
    void consumerProperties_avroBytes_deserializeToTheGeneratedVehiclePosition() {
        CleanVehiclePosition record =
                new CleanVehiclePosition(
                        "0055",
                        "01216",
                        null,
                        "bus",
                        "2550",
                        "55",
                        1,
                        null,
                        null,
                        null,
                        null,
                        Instant.parse("2026-11-25T10:00:00Z"),
                        Instant.parse("2026-11-25T10:00:01.250Z"),
                        60.1699,
                        24.9384,
                        90,
                        5.5,
                        null,
                        1);
        Map<String, Object> consumerProperties =
                VehicleReportConsumer.consumerProperties(
                        new KafkaSettingsRecord("localhost:9092", MOCK_REGISTRY, TOPIC, "hfp.stop-event.v1", false));

        try (KafkaAvroSerializer serializer = new KafkaAvroSerializer();
                KafkaAvroDeserializer deserializer = new KafkaAvroDeserializer()) {
            serializer.configure(
                    Map.of(AbstractKafkaSchemaSerDeConfig.SCHEMA_REGISTRY_URL_CONFIG, MOCK_REGISTRY), false);
            deserializer.configure(consumerProperties, false);

            Object decoded = deserializer.deserialize(TOPIC, serializer.serialize(TOPIC, record));

            assertThat(decoded).isInstanceOf(CleanVehiclePosition.class).isEqualTo(record);
        }
    }
}
