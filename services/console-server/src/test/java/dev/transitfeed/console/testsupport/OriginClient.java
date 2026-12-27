package dev.transitfeed.console.testsupport;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

/** A request as a browser sends it for a page, over real HTTP. */
public final class OriginClient {

    private OriginClient() {}

    /** The status and headers of a GET that carries no Origin. The body is not read: a stream has no end. */
    public static HttpResponse<InputStream> ask(int port, String path) throws IOException, InterruptedException {
        return send(request(port, path));
    }

    public static HttpResponse<InputStream> ask(int port, String path, String origin)
            throws IOException, InterruptedException {
        return send(request(port, path).header("Origin", origin));
    }

    public static HttpResponse<InputStream> askWithMethod(int port, String path, String origin, String method)
            throws IOException, InterruptedException {
        return send(request(port, path)
                .method(method, HttpRequest.BodyPublishers.noBody())
                .header("Origin", origin));
    }

    private static HttpRequest.Builder request(int port, String path) {
        return HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .timeout(Duration.ofSeconds(10))
                .GET();
    }

    private static HttpResponse<InputStream> send(HttpRequest.Builder request)
            throws IOException, InterruptedException {
        HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
        HttpResponse<InputStream> response = client.send(request.build(), HttpResponse.BodyHandlers.ofInputStream());
        response.body().close();
        return response;
    }
}
