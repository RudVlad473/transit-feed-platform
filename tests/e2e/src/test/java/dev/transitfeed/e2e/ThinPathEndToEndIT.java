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
        // The documentation example's own figures: its "lat" is 24.9435 and its "long" is 60.1967.
        assertEquals(24.9435, data.get("latitude").doubleValue());
        assertEquals(60.1967, data.get("longitude").doubleValue());
        // The documentation example carries dl 600, which HSL defines as ahead of schedule; the pushed
        // delay_seconds is positive when late, so the same vehicle is 600 seconds early: -600.
        assertEquals(-600, data.get("delay_seconds").intValue());
        assertEquals(List.of(), PushContract.violations(event.data()));

        // The event came out of Kafka, so the record is on the real topic; its key is read from the
        // topic levels and its value is framed with the registry's first id. The registry is empty at
        // the start of every run and hands out ids from 1 in registration order, and the thin path
        // registers one schema, so the literal is the spec value; the registration command's output
        // is not the oracle, since an ingest that registered the schema itself would match it.
        List<TopicReader.Position> onTopic = stack.topicReader().readAll();
        List<String> keys = onTopic.stream().map(TopicReader.Position::key).distinct().toList();
        assertTrue(keys.contains("0055/01216"), "keys on " + ThinPathStack.TOPIC + ": " + keys);
        assertTrue(
                onTopic.stream().allMatch(position -> position.schemaId() == 1),
                "every value is framed with schema id 1, got "
                        + onTopic.stream().map(TopicReader.Position::schemaId).distinct().toList());
    }
}
