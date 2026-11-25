package dev.transitfeed.e2e;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/**
 * Failure and boundary behaviour of the thin path, observed on the stream, on the real topic and on
 * the ingest's readiness endpoint. Each test uses a vehicle of its own, so the tail of another
 * test's publishing cannot be mistaken for its events.
 */
class ThinPathNegativeEndToEndIT {

    private static final String OPERATOR = HslExample.EXAMPLE_OPERATOR;

    private static ThinPathStack stack;

    @BeforeAll
    static void startStack() {
        stack = ThinPathStack.get();
    }

    @Test
    void malformedPayload_isDropped_andIngestStaysReady() {
        String vehicle = "01001";
        HslExample valid = HslExample.documentation().forVehicle(OPERATOR, vehicle).withField("lat", 60.2001);
        // Each malformed payload carries a latitude the valid one does not, so a leak would be visible.
        HslExample marked = HslExample.documentation().forVehicle(OPERATOR, vehicle).withField("lat", 61.5);
        String empty = "";
        String cutInHalf = marked.payload().substring(0, marked.payload().length() / 2);
        String wrongWrapper = marked.payload().replace("\"VP\"", "\"ARR\"");

        SseClient.Event first;
        List<SseClient.Event> everything;
        try (SseClient stream = new SseClient(stack.streamUrl())) {
            for (String malformed : List.of(empty, cutInHalf, wrongWrapper)) {
                stack.publish(valid.topic(), malformed);
            }
            first = stack.publishUntilSeen(stream, valid, vehicle);
            everything = stream.received();
        }

        // All of the vehicle's messages share one key and so one partition, in publishing order: a
        // malformed payload that got through would have come out before the valid one.
        assertEquals(60.2001, dataOf(first).get("latitude").doubleValue());
        assertEquals(List.of(), latitudesOtherThan(everything, vehicle, 60.2001));
        assertEquals(200, stack.ingestReadinessStatus());
    }

    @Test
    void reportWithoutCoordinates_isNotPushed() {
        String withoutCoordinates = "01002";
        String withCoordinates = "01003";
        HslExample missing = HslExample.documentation()
                .forVehicle(OPERATOR, withoutCoordinates)
                .withNull("lat")
                .withNull("long");
        HslExample present = HslExample.documentation().forVehicle(OPERATOR, withCoordinates);

        List<SseClient.Event> everything;
        try (SseClient stream = new SseClient(stack.streamUrl())) {
            stack.publish(missing.topic(), missing.payload());
            stack.publishUntilSeen(stream, present, withCoordinates);
            // The first vehicle's message was published earlier but sits on another partition, so
            // allow the consumer to finish the batch before concluding that it never came.
            pause(Duration.ofSeconds(2));
            everything = stream.received();
        }

        assertTrue(
                everything.stream().noneMatch(event -> withoutCoordinates.equals(ThinPathStack.vehicleOf(event))),
                "events received: " + everything);
    }

    @Test
    void divergentOper_stillKeysByTopicOperator() {
        int divergentOperator = 77;
        HslExample example = HslExample.documentation().withField("oper", divergentOperator);

        List<TopicReader.Position> matching = publishUntilOnTopic(example, divergentOperator);

        for (TopicReader.Position position : matching) {
            assertEquals("0055/01216", position.key());
            assertEquals(Integer.valueOf(divergentOperator), position.get("operating_contractor_id"));
            assertEquals("0055", position.text("operator_id"));
            assertEquals("01216", position.text("vehicle_number"));
        }
    }

    @Test
    void lateVehicle_isPushedWithPositiveDelay() {
        String vehicle = "01004";
        // The wire dl is negative when late (domain ADR 0003): -57 is 57 seconds late.
        HslExample late = HslExample.documentation().forVehicle(OPERATOR, vehicle).withField("dl", -57);

        SseClient.Event event;
        try (SseClient stream = new SseClient(stack.streamUrl())) {
            event = stack.publishUntilSeen(stream, late, vehicle);
        }

        assertEquals(57, dataOf(event).get("delay_seconds").intValue());
        assertEquals(List.of(), PushContract.violations(event.data()));
    }

    /** The latitudes of the vehicle's events that differ from the expected one. */
    private static List<Double> latitudesOtherThan(List<SseClient.Event> events, String vehicle, double expected) {
        return events.stream()
                .filter(event -> vehicle.equals(ThinPathStack.vehicleOf(event)))
                .map(event -> dataOf(event).get("latitude").doubleValue())
                .filter(latitude -> latitude != expected)
                .toList();
    }

    /**
     * Publishes the example every 500 ms until the topic holds a record whose operating_contractor_id
     * is the given one, and returns every such record.
     */
    private static List<TopicReader.Position> publishUntilOnTopic(HslExample example, int operatingContractorId) {
        TopicReader reader = stack.topicReader();
        Instant deadline = Instant.now().plus(ThinPathStack.PATIENCE);
        while (Instant.now().isBefore(deadline)) {
            stack.publish(example.topic(), example.payload());
            pause(ThinPathStack.PUBLISH_INTERVAL);
            List<TopicReader.Position> matching = reader.readAll().stream()
                    .filter(position ->
                            Integer.valueOf(operatingContractorId).equals(position.get("operating_contractor_id")))
                    .toList();
            if (!matching.isEmpty()) {
                return matching;
            }
        }
        throw new AssertionError(
                "no record with operating_contractor_id " + operatingContractorId + " on " + ThinPathStack.TOPIC
                        + " within " + ThinPathStack.PATIENCE);
    }

    private static void pause(Duration duration) {
        try {
            Thread.sleep(duration);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("interrupted", interrupted);
        }
    }

    private static JsonNode dataOf(SseClient.Event event) {
        return HslExample.JSON.readTree(event.data());
    }
}
