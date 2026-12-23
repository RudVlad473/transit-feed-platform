package dev.transitfeed.console.adapter.inbound.web;

import dev.transitfeed.console.adapter.inbound.web.records.HistoryMomentResponseRecord;
import dev.transitfeed.console.application.exceptions.HistoryUnavailableException;
import dev.transitfeed.console.application.port.inbound.ReadHistoryMomentPort;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import jakarta.validation.constraints.Pattern;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Answers what the fleet looked like at one past moment. */
@RestController
public class HistoryMomentsController {

    /** An ISO 8601 instant in UTC, years 1970 to 2999: the reader takes milliseconds since 1970. */
    private static final String UTC_INSTANT =
            "^(19[7-9][0-9]|2[0-9]{3})-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\\.[0-9]{1,9})?Z$";

    private static final Logger LOG = LoggerFactory.getLogger(HistoryMomentsController.class);

    private final ReadHistoryMomentPort readHistoryMoment;
    private final String retryAfterSeconds;

    public HistoryMomentsController(ReadHistoryMomentPort readHistoryMoment, PlatformSettingsRecord settings) {
        this.readHistoryMoment = readHistoryMoment;
        this.retryAfterSeconds = Long.toString(settings.history().retryAfter().toSeconds());
    }

    @GetMapping(path = "/api/v1/history-moments", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<HistoryMomentResponseRecord> historyMoment(
            @RequestParam("at") @Pattern(regexp = UTC_INSTANT) String at) {
        Instant moment;
        try {
            moment = Instant.parse(at);
        } catch (DateTimeParseException noSuchDate) {
            // The pattern holds the shape, not the calendar: a 30th of February ends here.
            return ResponseEntity.badRequest().build();
        }
        try {
            return ResponseEntity.ok(HistoryMomentResponseRecord.from(readHistoryMoment.read(moment)));
        } catch (HistoryUnavailableException unavailable) {
            LOG.warn("history reader did not answer for {}", moment, unavailable);
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .header(HttpHeaders.RETRY_AFTER, retryAfterSeconds)
                    .build();
        }
    }
}
