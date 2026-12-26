package dev.transitfeed.console.config.records;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.net.URI;
import java.time.Duration;
import org.hibernate.validator.constraints.time.DurationMin;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * How console-server answers past moments; ADR-tech-0023 holds the timeouts and the capacity.
 *
 * <p>retryAfter: what a browser is told to wait when a moment or the gaps are refused.
 * maxMomentsInFlight: bounds the past moments answered at a time, and so the heap they hold.
 * momentWriteDeadline: from an answer's first byte, so it sets the slowest link that gets it whole.
 */
public record HistorySettingsRecord(
        @NotNull @DefaultValue("http://history-reader:8000") URI readerUrl,
        @DurationMin(millis = 1) @DefaultValue("2s") Duration connectTimeout,
        @DurationMin(millis = 1) @DefaultValue("30s") Duration readTimeout,
        @DurationMin(seconds = 1) @DefaultValue("5s") Duration retryAfter,
        @Min(1) @DefaultValue("4") int maxMomentsInFlight,
        @DurationMin(millis = 1) @DefaultValue("30s") Duration momentWriteDeadline) {}
