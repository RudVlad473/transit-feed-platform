package dev.transitfeed.e2e;

import java.io.UncheckedIOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.stream.Stream;

/**
 * A browser-like reader of one server-sent event stream. It parses frames as the SSE specification
 * says (a comment line starts with a colon, one optional space after the field colon is dropped), so
 * it does not depend on how the server spaces its fields.
 */
final class SseClient implements AutoCloseable {

    record Event(String name, String data) {}

    private final LinkedBlockingQueue<Event> unread = new LinkedBlockingQueue<>();
    private final List<Event> received = new CopyOnWriteArrayList<>();
    private final HttpResponse<Stream<String>> response;
    private final Thread reader;

    /** Opens the stream and returns once the response head has arrived with status 200. */
    SseClient(URI stream) {
        HttpRequest request = HttpRequest.newBuilder(stream)
                .header("Accept", "text/event-stream")
                .GET()
                .build();
        try {
            response = HttpClient.newHttpClient()
                    .sendAsync(request, HttpResponse.BodyHandlers.ofLines())
                    .get(15, TimeUnit.SECONDS);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("interrupted while opening " + stream, interrupted);
        } catch (ExecutionException | TimeoutException failed) {
            throw new IllegalStateException("could not open " + stream, failed);
        }
        if (response.statusCode() != 200) {
            throw new IllegalStateException("GET " + stream + " answered " + response.statusCode());
        }
        reader = Thread.ofVirtual().name("sse-reader").start(this::readFrames);
    }

    /** The next event not yet taken, or empty when none arrives within the wait. */
    Optional<Event> next(Duration wait) {
        try {
            return Optional.ofNullable(unread.poll(wait.toMillis(), TimeUnit.MILLISECONDS));
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            return Optional.empty();
        }
    }

    /** Every event read so far, in arrival order, whether or not it was taken with {@link #next}. */
    List<Event> received() {
        return List.copyOf(received);
    }

    @Override
    public void close() {
        response.body().close();
        reader.interrupt();
    }

    private void readFrames() {
        String name = "message";
        StringBuilder data = new StringBuilder();
        try (Stream<String> lines = response.body()) {
            for (String line : (Iterable<String>) lines::iterator) {
                if (line.isEmpty()) {
                    if (data.length() > 0) {
                        Event event = new Event(name, data.substring(0, data.length() - 1));
                        received.add(event);
                        unread.add(event);
                    }
                    name = "message";
                    data.setLength(0);
                } else if (!line.startsWith(":")) {
                    int colon = line.indexOf(':');
                    String field = colon < 0 ? line : line.substring(0, colon);
                    String value = colon < 0 ? "" : line.substring(colon + 1);
                    if (value.startsWith(" ")) {
                        value = value.substring(1);
                    }
                    if (field.equals("event")) {
                        name = value;
                    } else if (field.equals("data")) {
                        data.append(value).append('\n');
                    }
                }
            }
        } catch (UncheckedIOException closed) {
            // The test closed the stream, or the server ended it; either way there is nothing left to read.
        }
    }
}
