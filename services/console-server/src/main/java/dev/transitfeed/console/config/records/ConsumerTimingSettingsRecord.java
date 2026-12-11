package dev.transitfeed.console.config.records;

import java.time.Duration;
import org.hibernate.validator.constraints.time.DurationMin;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** The waits of the vehicle report consumer: how long one Kafka call may block and how it retries. */
public record ConsumerTimingSettingsRecord(
        @DurationMin(millis = 1) @DefaultValue("500ms") Duration pollTimeout,
        @DurationMin(millis = 1) @DefaultValue("5s") Duration metadataTimeout,
        @DurationMin(millis = 1) @DefaultValue("500ms") Duration firstBackoff,
        @DurationMin(millis = 1) @DefaultValue("10s") Duration longestBackoff,
        @DurationMin(millis = 1) @DefaultValue("10s") Duration stopWait) {}
