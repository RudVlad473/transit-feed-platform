package dev.transitfeed.console.adapter.inbound.web;

import dev.transitfeed.console.adapter.inbound.web.records.HistoryMomentResponseRecord;
import dev.transitfeed.console.application.exceptions.HistoryRefusedException;
import dev.transitfeed.console.application.exceptions.HistoryUnavailableException;
import dev.transitfeed.console.application.exceptions.MomentBeforeHistoryException;
import dev.transitfeed.console.application.port.inbound.ReadHistoryMomentPort;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import jakarta.validation.constraints.Pattern;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.Optional;
import org.jspecify.annotations.Nullable;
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

    public static final String PATH = "/api/v1/snapshots:lookup";

    private static final String DATE_AND_TIME =
            "(19[7-9][0-9]|2[0-9]{3})-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}";

    /** An ISO 8601 instant, in UTC or with an offset. */
    private static final String INSTANT = "^" + DATE_AND_TIME + "(\\.[0-9]{1,9})?(Z|[+-][0-9]{2}:[0-9]{2})$";

    /** An ISO 8601 local date and time, to the second. */
    private static final String LOCAL_TIME = "^" + DATE_AND_TIME + "$";

    /** How far a browser's clock may run ahead of this one before its moment counts as the future. */
    private static final Duration CLOCK_LEAD = Duration.ofSeconds(5);

    private static final Logger LOG = LoggerFactory.getLogger(HistoryMomentsController.class);

    private final ReadHistoryMomentPort readHistoryMoment;
    private final String retryAfterSeconds;
    private final Clock clock;
    private final HelsinkiTimeMapper helsinkiTime = new HelsinkiTimeMapper();

    public HistoryMomentsController(
            ReadHistoryMomentPort readHistoryMoment, PlatformSettingsRecord settings, Clock clock) {
        this.readHistoryMoment = readHistoryMoment;
        this.retryAfterSeconds = Long.toString(settings.history().retryAfter().toSeconds());
        this.clock = clock;
    }

    @GetMapping(path = PATH, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<HistoryMomentResponseRecord> historyMoment(
            @RequestParam(name = "at", required = false) @Pattern(regexp = INSTANT) @Nullable String at,
            @RequestParam(name = "local_time", required = false) @Pattern(regexp = LOCAL_TIME) @Nullable
                    String localTime) {
        Optional<Instant> asked = momentOf(at, localTime);
        if (asked.isEmpty()) {
            return ResponseEntity.badRequest().build();
        }
        Instant moment = asked.get();
        try {
            return ResponseEntity.ok(HistoryMomentResponseRecord.from(readHistoryMoment.read(moment)));
        } catch (MomentBeforeHistoryException beforeHistory) {
            return ResponseEntity.notFound().build();
        } catch (HistoryRefusedException refused) {
            LOG.debug("history reader refused {} for now", moment);
            return createRetryLater();
        } catch (HistoryUnavailableException unavailable) {
            LOG.warn("history reader did not answer for {}", moment, unavailable);
            return createRetryLater();
        }
    }

    private ResponseEntity<HistoryMomentResponseRecord> createRetryLater() {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .header(HttpHeaders.RETRY_AFTER, retryAfterSeconds)
                .build();
    }

    /**
     * The one moment the request names; empty when it names none or two, names no real date, or names
     * a moment before 1970 (the reader counts milliseconds from there) or in the future.
     */
    private Optional<Instant> momentOf(@Nullable String at, @Nullable String localTime) {
        Instant moment;
        try {
            if (at != null && localTime == null) {
                moment = Instant.parse(at);
            } else if (at == null && localTime != null) {
                moment = helsinkiTime.toInstant(LocalDateTime.parse(localTime));
            } else {
                return Optional.empty();
            }
        } catch (DateTimeParseException noSuchDate) {
            // The patterns hold the shape, not the calendar: a 30th of February ends here.
            return Optional.empty();
        }
        boolean isAnswerable = !moment.isBefore(Instant.EPOCH) && !moment.isAfter(clock.instant().plus(CLOCK_LEAD));
        return isAnswerable ? Optional.of(moment) : Optional.empty();
    }
}
