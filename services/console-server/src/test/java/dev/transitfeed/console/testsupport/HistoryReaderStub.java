package dev.transitfeed.console.testsupport;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.jspecify.annotations.Nullable;

/**
 * A real HTTP server standing in for one route of the history reader, reached over a path that is
 * closed until {@link #open} and can be closed again. It notes the query of every request.
 */
public final class HistoryReaderStub implements AutoCloseable {

    private final HttpServer server;
    private final TcpForwarder path;
    private final List<@Nullable String> asked = new CopyOnWriteArrayList<>();
    private volatile String answer = "";
    private volatile int status = 200;

    private HistoryReaderStub(String route, @Nullable String onlyQuery) throws IOException {
        this.server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext(route, exchange -> {
            try (exchange) {
                String query = exchange.getRequestURI().getQuery();
                asked.add(query);
                int given = status;
                if (given == 200 && onlyQuery != null && !onlyQuery.equals(query)) {
                    given = 404;
                }
                if (given != 200) {
                    exchange.sendResponseHeaders(given, -1);
                    return;
                }
                byte[] body = answer.getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, body.length);
                try (OutputStream out = exchange.getResponseBody()) {
                    out.write(body);
                }
            }
        });
        this.path = new TcpForwarder(
                InetAddress.getLoopbackAddress().getHostAddress(), server.getAddress().getPort());
        server.start();
    }

    /** A stub of the route that gives its answer to every request. */
    public static HistoryReaderStub of(String route) {
        return started(route, null);
    }

    /** A stub of the route that gives its answer to that one query, and 404 to any other. */
    public static HistoryReaderStub answeringOnly(String route, String query) {
        return started(route, query);
    }

    private static HistoryReaderStub started(String route, @Nullable String onlyQuery) {
        try {
            return new HistoryReaderStub(route, onlyQuery);
        } catch (IOException unbound) {
            throw new UncheckedIOException(unbound);
        }
    }

    public String url() {
        return "http://127.0.0.1:" + path.port();
    }

    /** Opens the path, forgetting what was asked, to give this answer with status 200. */
    public void open(String body) throws IOException {
        answer = body;
        status = 200;
        asked.clear();
        path.open();
    }

    /** From now on every request gets this status and no body. */
    public void refuseWith(int refusal) {
        status = refusal;
    }

    /** The queries asked since the path was last opened, null for a request without one. */
    public List<@Nullable String> asked() {
        return new ArrayList<>(asked);
    }

    /** Stops listening on the path and cuts its connections; {@link #open} opens it again. */
    public void closePath() throws IOException {
        path.close();
    }

    @Override
    public void close() throws IOException {
        path.close();
        server.stop(0);
    }
}
