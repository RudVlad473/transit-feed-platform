package dev.transitfeed.eventlog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Named.named;

import io.confluent.kafka.schemaregistry.client.rest.exceptions.RestClientException;
import java.io.EOFException;
import java.net.ConnectException;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.util.stream.Stream;
import org.apache.avro.InvalidNumberEncodingException;
import org.apache.kafka.common.KafkaException;
import org.apache.kafka.common.errors.SerializationException;
import org.apache.kafka.common.errors.TimeoutException;
import org.junit.jupiter.api.Named;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

class ReplayingConsumerTest {

    // The registry client's 500 and 503 reach the consumer inside Kafka's TimeoutException (kafka-schema-serializer 8.4.1).
    private static Stream<Named<KafkaException>> failuresOfARegistryThatDidNotAnswer() {
        return Stream.of(
                named("connection refused", decodeFailure(new ConnectException("Connection refused"))),
                named("unknown host", decodeFailure(new UnknownHostException("schema-registry"))),
                named("read timed out", decodeFailure(new SocketTimeoutException("Read timed out"))),
                named("registry answers 500", new TimeoutException(
                        "Error retrieving schema", new RestClientException("Internal Server Error", 500, 50001))),
                named("registry answers 503", new TimeoutException(
                        "Error retrieving schema", new RestClientException("Service Unavailable", 503, 50301))));
    }

    @ParameterizedTest
    @MethodSource("failuresOfARegistryThatDidNotAnswer")
    void isRegistryUnreachable_registryThatDidNotAnswer_isTrue(KafkaException failure) {
        boolean unreachable = ReplayingConsumer.isRegistryUnreachable(failure);

        assertThat(unreachable).isTrue();
    }

    private static Stream<Named<KafkaException>> failuresThatReadingAgainCannotMend() {
        return Stream.of(
                named("schema id not found", decodeFailure(new RestClientException("Schema not found", 404, 40403))),
                named("status just below 500", decodeFailure(new RestClientException("Client closed request", 499, 49901))),
                named("truncated payload", decodeFailure(new EOFException())),
                named("garbage payload", decodeFailure(new InvalidNumberEncodingException("Invalid int encoding"))),
                named("no magic byte", decodeFailure(new IllegalArgumentException("Unknown magic byte!"))),
                named("no cause", new SerializationException("Error deserializing")));
    }

    @ParameterizedTest
    @MethodSource("failuresThatReadingAgainCannotMend")
    void isRegistryUnreachable_failureThatReadingAgainCannotMend_isFalse(KafkaException failure) {
        boolean unreachable = ReplayingConsumer.isRegistryUnreachable(failure);

        assertThat(unreachable).isFalse();
    }

    private static SerializationException decodeFailure(Exception cause) {
        return new SerializationException("Error deserializing", cause);
    }
}
