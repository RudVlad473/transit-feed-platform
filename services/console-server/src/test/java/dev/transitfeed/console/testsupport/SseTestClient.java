package dev.transitfeed.console.testsupport;

import dev.transitfeed.console.testsupport.records.SseFrameRecord;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;

/** A browser-like reader of the stream over real HTTP, with frames parsed as the SSE specification says. */
public final class SseTestClient implements AutoCloseable {

    public static final String STREAM_PATH = "/api/v1/vehiclePositions:stream";

    /** How long a stream test waits for a frame, or for the broadcaster's subscribers to change. */
    public static final Duration WAIT = Duration.ofSeconds(5);

    private static final String END_OF_STREAM = "\0end of stream";

    private final HttpResponse<InputStream> response;
    private final BlockingQueue<String> lines = new LinkedBlockingQueue<>();
    private final Thread reader;

    private SseTestClient(HttpResponse<InputStream> response) {
        this.response = response;
        this.reader = Thread.ofVirtual().name("sse-test-reader").unstarted(this::readLines);
        this.reader.start();
    }

    public static SseTestClient open(int port) throws IOException, InterruptedException {
        return open(port, STREAM_PATH);
    }

    public static SseTestClient open(int port, String path) throws IOException, InterruptedException {
        HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
        HttpRequest request =
                HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                        .header("Accept", "text/event-stream")
                        .GET()
                        .build();
        return new SseTestClient(client.send(request, HttpResponse.BodyHandlers.ofInputStream()));
    }

    public int status() {
        return response.statusCode();
    }

    public HttpResponse<InputStream> response() {
        return response;
    }

    /** The next frame, failing the test when none completes within the timeout. */
    public SseFrameRecord nextFrame(Duration timeout) throws InterruptedException {
        long deadline = System.nanoTime() + timeout.toNanos();
        String event = "message";
        String comment = "";
        StringBuilder data = new StringBuilder();
        boolean hasData = false;
        boolean started = false;
        while (true) {
            long remaining = deadline - System.nanoTime();
            String line = remaining <= 0 ? null : lines.poll(remaining, TimeUnit.NANOSECONDS);
            if (line == null) {
                throw new AssertionError("no complete SSE frame within " + timeout);
            }
            if (line.equals(END_OF_STREAM)) {
                throw new AssertionError("the stream ended before a complete SSE frame");
            }
            if (line.isEmpty()) {
                if (started) {
                    return new SseFrameRecord(event, data.toString(), comment);
                }
                continue;
            }
            started = true;
            if (line.startsWith(":")) {
                comment = withoutOneLeadingSpace(line.substring(1));
                continue;
            }
            int colon = line.indexOf(':');
            String field = colon < 0 ? line : line.substring(0, colon);
            String value = colon < 0 ? "" : withoutOneLeadingSpace(line.substring(colon + 1));
            if (field.equals("event")) {
                event = value;
            } else if (field.equals("data")) {
                if (hasData) {
                    data.append('\n');
                }
                data.append(value);
                hasData = true;
            }
        }
    }

    /** The first frame within the timeout that satisfies the predicate; earlier frames are discarded. */
    public SseFrameRecord awaitFrame(Predicate<SseFrameRecord> wanted, Duration timeout) throws InterruptedException {
        long deadline = System.nanoTime() + timeout.toNanos();
        while (true) {
            Duration remaining = Duration.ofNanos(deadline - System.nanoTime());
            SseFrameRecord frame = nextFrame(remaining.isNegative() ? Duration.ZERO : remaining);
            if (wanted.test(frame)) {
                return frame;
            }
        }
    }

    @Override
    public void close() throws IOException {
        response.body().close();
        reader.interrupt();
    }

    private void readLines() {
        try (BufferedReader buffered =
                new BufferedReader(new InputStreamReader(response.body(), StandardCharsets.UTF_8))) {
            String line = buffered.readLine();
            while (line != null) {
                lines.add(line);
                line = buffered.readLine();
            }
        } catch (IOException closed) {
            // the test closed the connection, or the server did
        }
        lines.add(END_OF_STREAM);
    }

    private static String withoutOneLeadingSpace(String value) {
        return value.startsWith(" ") ? value.substring(1) : value;
    }
}
