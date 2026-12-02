package dev.transitfeed.e2e;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * The HSL documentation example of a Position report, read from the ingest service's fixture file.
 * Expected values in the tests come from here, never from running the services.
 */
final class HslExample {

    static final JsonMapper JSON = JsonMapper.builder().build();

    /** The topic of the example as the HSL page shows it; operator 0055 and vehicle 01216 are its key. */
    static final String EXAMPLE_OPERATOR = "0055";

    static final String EXAMPLE_VEHICLE = "01216";

    private static final Path FIXTURE = Path.of(System.getProperty("repo.root"))
            .resolve("services/hfp-feed-ingest/src/hfp_feed_ingest/tests/fixtures/hsl_doc_vp_0055_01216.json");

    private final String topic;
    private final ObjectNode payload;

    private HslExample(String topic, ObjectNode payload) {
        this.topic = topic;
        this.payload = payload;
    }

    /** The documentation example exactly as the HSL page shows it. */
    static HslExample documentation() {
        try {
            JsonNode fixture = JSON.readTree(Files.readString(FIXTURE));
            return new HslExample(
                    fixture.get("topic").asString(), (ObjectNode) fixture.get("payload").deepCopy());
        } catch (IOException unreadable) {
            throw new UncheckedIOException("cannot read " + FIXTURE, unreadable);
        }
    }

    /** The example for another vehicle: only the two topic levels that name the vehicle change. */
    HslExample forVehicle(String operator, String vehicle) {
        String moved = topic.replace(
                "/" + EXAMPLE_OPERATOR + "/" + EXAMPLE_VEHICLE + "/", "/" + operator + "/" + vehicle + "/");
        if (moved.equals(topic) && !(operator.equals(EXAMPLE_OPERATOR) && vehicle.equals(EXAMPLE_VEHICLE))) {
            throw new IllegalStateException("the example topic has no operator/vehicle levels to replace: " + topic);
        }
        return new HslExample(moved, payload.deepCopy());
    }

    HslExample withField(String field, int value) {
        ObjectNode copy = body();
        copy.put(field, value);
        return new HslExample(topic, wrap(copy));
    }

    HslExample withField(String field, double value) {
        ObjectNode copy = body();
        copy.put(field, value);
        return new HslExample(topic, wrap(copy));
    }

    HslExample withNull(String field) {
        ObjectNode copy = body();
        copy.putNull(field);
        return new HslExample(topic, wrap(copy));
    }

    String topic() {
        return topic;
    }

    String payload() {
        return payload.toString();
    }

    /** The value of one field of the report body (the object under {@code VP}). */
    JsonNode field(String field) {
        return payload.get("VP").get(field);
    }

    private ObjectNode body() {
        return (ObjectNode) payload.get("VP").deepCopy();
    }

    private static ObjectNode wrap(ObjectNode body) {
        ObjectNode wrapper = JSON.createObjectNode();
        wrapper.set("VP", body);
        return wrapper;
    }
}
