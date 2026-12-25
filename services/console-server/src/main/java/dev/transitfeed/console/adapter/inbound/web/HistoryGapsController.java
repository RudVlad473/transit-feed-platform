package dev.transitfeed.console.adapter.inbound.web;

import dev.transitfeed.console.adapter.inbound.web.records.HistoryGapsResponseRecord;
import dev.transitfeed.console.application.exceptions.HistoryRefusedException;
import dev.transitfeed.console.application.exceptions.HistoryUnavailableException;
import dev.transitfeed.console.application.port.inbound.ReadHistoryGapsPort;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Answers where the history starts, how far it reaches and where it has gaps. */
@RestController
public class HistoryGapsController {

    private static final Logger LOG = LoggerFactory.getLogger(HistoryGapsController.class);

    private final ReadHistoryGapsPort readHistoryGaps;
    private final String retryAfterSeconds;

    public HistoryGapsController(ReadHistoryGapsPort readHistoryGaps, PlatformSettingsRecord settings) {
        this.readHistoryGaps = readHistoryGaps;
        this.retryAfterSeconds = Long.toString(settings.history().retryAfter().toSeconds());
    }

    @GetMapping(path = "/api/v1/recordingHistory", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<HistoryGapsResponseRecord> historyGaps() {
        try {
            return ResponseEntity.ok(HistoryGapsResponseRecord.from(readHistoryGaps.read()));
        } catch (HistoryRefusedException refused) {
            LOG.debug("history reader refused the gaps for now");
            return createRetryLater();
        } catch (HistoryUnavailableException unavailable) {
            LOG.warn("history reader did not answer for the gaps", unavailable);
            return createRetryLater();
        }
    }

    private ResponseEntity<HistoryGapsResponseRecord> createRetryLater() {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .header(HttpHeaders.RETRY_AFTER, retryAfterSeconds)
                .build();
    }
}
