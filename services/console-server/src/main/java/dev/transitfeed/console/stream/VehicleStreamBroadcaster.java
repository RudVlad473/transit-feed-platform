package dev.transitfeed.console.stream;

import dev.transitfeed.console.domain.PositionReport;
import java.io.IOException;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** First form: sends inline to every emitter. The bounded, serialised design replaces the internals. */
@Component
public class VehicleStreamBroadcaster {

    static final String EVENT_NAME = "vehicle-position";

    private final Set<SseEmitter> emitters = ConcurrentHashMap.newKeySet();

    public SseEmitter subscribe() {
        SseEmitter emitter = new SseEmitter(0L);
        emitters.add(emitter);
        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(() -> emitters.remove(emitter));
        emitter.onError(failure -> emitters.remove(emitter));
        try {
            emitter.send(SseEmitter.event().comment("connected"));
        } catch (IOException | IllegalStateException failed) {
            emitters.remove(emitter);
        }
        return emitter;
    }

    public void publish(PositionReport report) {
        VehiclePositionEvent event = VehiclePositionEvent.from(report);
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event().name(EVENT_NAME).data(event, MediaType.APPLICATION_JSON));
            } catch (IOException | IllegalStateException failed) {
                emitters.remove(emitter);
            }
        }
    }
}
