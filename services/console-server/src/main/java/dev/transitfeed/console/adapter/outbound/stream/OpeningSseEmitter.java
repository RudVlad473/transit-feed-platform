package dev.transitfeed.console.adapter.outbound.stream;

import org.springframework.http.server.ServerHttpResponse;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Spring buffers, without bound, whatever is sent before it has attached the response to the
 * emitter. So nothing is sent until the container is about to attach it: this hook of the
 * emitter runs just before. Until then a bounded queue holds the items.
 */
final class OpeningSseEmitter extends SseEmitter {

    private final Runnable onResponseAttached;

    OpeningSseEmitter(long timeoutMillis, Runnable onResponseAttached) {
        super(timeoutMillis);
        this.onResponseAttached = onResponseAttached;
    }

    @Override
    protected void extendResponse(ServerHttpResponse response) {
        super.extendResponse(response);
        onResponseAttached.run();
    }
}
