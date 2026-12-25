package dev.transitfeed.console.adapter.outbound.stream;

import dev.transitfeed.console.adapter.outbound.stream.exceptions.CapacityExceededException;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
public class VehicleStreamController {

    private final VehicleStreamBroadcaster broadcaster;
    private final String retryAfterSeconds;

    public VehicleStreamController(VehicleStreamBroadcaster broadcaster, PlatformSettingsRecord settings) {
        this.broadcaster = broadcaster;
        this.retryAfterSeconds = Long.toString(settings.stream().retryAfter().toSeconds());
    }

    // TODO: .planning/todos/pending/2026-12-25-remove-the-released-paths-of-server-time-and-the-stream.md -
    // remove the second path, asked for by tabs opened before the rename, after the first release that
    // serves the new one.
    @GetMapping(
            path = {"/api/v1/vehiclePositions:stream", "/api/v1/vehicle-positions/stream"},
            produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public ResponseEntity<SseEmitter> stream() {
        try {
            return ResponseEntity.ok(broadcaster.subscribe());
        } catch (CapacityExceededException full) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .header(HttpHeaders.RETRY_AFTER, retryAfterSeconds)
                    .build();
        }
    }
}
