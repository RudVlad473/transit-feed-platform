package dev.transitfeed.console.adapter.inbound.web;

import dev.transitfeed.console.adapter.inbound.web.records.ServerTimeResponseRecord;
import java.time.Clock;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Lets a browser estimate how far its clock is from this server's. */
@RestController
public class ServerTimeController {

    private final Clock clock;

    public ServerTimeController(Clock clock) {
        this.clock = clock;
    }

    // TODO: .planning/todos/pending/2026-12-25-remove-the-released-paths-of-server-time-and-the-stream.md -
    // remove the second path, asked for by tabs opened before the rename, after the first release that
    // serves the new one.
    @GetMapping(
            path = {"/api/v1/serverTime", "/api/v1/server-time"},
            produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ServerTimeResponseRecord> serverTime() {
        // A cached answer would be an old time, and the offset computed from it wrong.
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(new ServerTimeResponseRecord(clock.millis()));
    }
}
