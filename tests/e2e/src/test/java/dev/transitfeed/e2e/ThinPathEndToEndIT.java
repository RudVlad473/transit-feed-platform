package dev.transitfeed.e2e;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** ACC-01: one MQTT message in, one schema-valid server-sent event out, through the real services. */
class ThinPathEndToEndIT {

    private static ThinPathStack stack;

    @BeforeAll
    static void startStack() {
        stack = ThinPathStack.get();
    }

    @Test
    void onePositionReport_reachesTheBrowserStream() {
        HslExample example = HslExample.documentation();

        SseClient.Event event;
        try (SseClient stream = new SseClient(stack.streamUrl())) {
            event = stack.publishUntilSeen(stream, example, HslExample.EXAMPLE_VEHICLE);
        }

        assertEquals("vehicle-position", event.name());
        JsonNode data = HslExample.JSON.readTree(event.data());
        assertEquals(HslExample.EXAMPLE_OPERATOR, data.get("operator_id").asString());
        assertEquals(HslExample.EXAMPLE_VEHICLE, data.get("vehicle_number").asString());
        assertEquals(example.field("lat").doubleValue(), data.get("latitude").doubleValue());
        assertEquals(example.field("long").doubleValue(), data.get("longitude").doubleValue());
        // The wire dl is negative when late; the pushed delay_seconds is positive when late.
        assertEquals(-example.field("dl").intValue(), data.get("delay_seconds").intValue());
        assertEquals(List.of(), PushContract.violations(event.data()));

        // The event came out of Kafka, so the record is on the real topic; its key is read from the
        // topic levels and its value is framed with the id the registration command printed.
        List<TopicReader.Position> onTopic = stack.topicReader().readAll();
        List<String> keys = onTopic.stream().map(TopicReader.Position::key).distinct().toList();
        assertTrue(keys.contains("0055/01216"), "keys on " + ThinPathStack.TOPIC + ": " + keys);
        assertTrue(
                onTopic.stream().allMatch(position -> position.schemaId() == stack.registeredSchemaId()),
                "every value is framed with schema id " + stack.registeredSchemaId());

        // The feed was the local broker: the ingest container names mosquitto, not the live host.
        List<String> environment = stack.ingestEnvironment();
        assertTrue(environment.contains("MQTT_HOST=mosquitto"), "environment: " + environment);
    }
}
