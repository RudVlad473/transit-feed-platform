package dev.transitfeed.console.adapters.web;

import dev.transitfeed.console.adapters.stream.VehicleStreamBroadcaster;
import dev.transitfeed.console.adapters.stream.VehicleStreamBroadcaster.CapacityExceededException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
public class VehicleStreamController {

    private static final String RETRY_AFTER_SECONDS = "5";

    private final VehicleStreamBroadcaster broadcaster;

    public VehicleStreamController(VehicleStreamBroadcaster broadcaster) {
        this.broadcaster = broadcaster;
    }

    @GetMapping(path = "/api/v1/vehicle-positions/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public ResponseEntity<SseEmitter> stream() {
        try {
            return ResponseEntity.ok(broadcaster.subscribe());
        } catch (CapacityExceededException full) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .header(HttpHeaders.RETRY_AFTER, RETRY_AFTER_SECONDS)
                    .build();
        }
    }
}
