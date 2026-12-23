package dev.transitfeed.console.config.records;

import jakarta.validation.constraints.NotNull;
import java.net.URI;
import java.time.Duration;
import org.hibernate.validator.constraints.time.DurationMin;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * How console-server asks the history reader for a past moment. The timeouts are ADR-tech-0023's;
 * {@code retryAfter} is what a browser is told to wait when the reader does not answer.
 */
public record HistorySettingsRecord(
        @NotNull @DefaultValue("http://history-reader:8000") URI readerUrl,
        @DurationMin(millis = 1) @DefaultValue("2s") Duration connectTimeout,
        @DurationMin(millis = 1) @DefaultValue("30s") Duration readTimeout,
        @DurationMin(seconds = 1) @DefaultValue("5s") Duration retryAfter) {}
