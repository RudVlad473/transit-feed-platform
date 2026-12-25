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

    // The second path is the one tabs opened before the rename ask for; it goes after one release.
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
