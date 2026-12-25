package dev.transitfeed.console.config.records;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.net.URI;
import java.time.Duration;
import org.hibernate.validator.constraints.time.DurationMin;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * How console-server answers past moments. The timeouts towards the history reader are
 * ADR-tech-0023's; {@code retryAfter} is what a browser is told to wait when a moment or the gaps are
 * refused. {@code maxMomentsInFlight}: past moments answered at a time. One answer held 9.6 MiB of
 * heap at 80,520 points, so four hold an eighth of the pod's 307 MiB. {@code momentWriteDeadline}:
 * how long a client has to read one, from its first byte. Within 30 s an answer of 3.4 MB needs about
 * 1 Mbit/s.
 */
public record HistorySettingsRecord(
        @NotNull @DefaultValue("http://history-reader:8000") URI readerUrl,
        @DurationMin(millis = 1) @DefaultValue("2s") Duration connectTimeout,
        @DurationMin(millis = 1) @DefaultValue("30s") Duration readTimeout,
        @DurationMin(seconds = 1) @DefaultValue("5s") Duration retryAfter,
        @Min(1) @DefaultValue("4") int maxMomentsInFlight,
        @DurationMin(millis = 1) @DefaultValue("30s") Duration momentWriteDeadline) {}
