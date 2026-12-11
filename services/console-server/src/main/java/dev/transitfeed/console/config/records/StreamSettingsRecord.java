package dev.transitfeed.console.config.records;

import jakarta.validation.constraints.Min;
import java.time.Duration;
import org.hibernate.validator.constraints.time.DurationMin;
import org.springframework.boot.context.properties.bind.DefaultValue;

public record StreamSettingsRecord(
        @Min(1) @DefaultValue("500") int maxEmitters,
        @Min(1) @DefaultValue("256") int queueCapacity,
        @DurationMin(millis = 1) @DefaultValue("15s") Duration heartbeatInterval,
        @Min(1) @DefaultValue("8") int sendPoolSize,
        @DurationMin(millis = 1) @DefaultValue("10s") Duration sendTimeout,
        @DurationMin(millis = 1) @DefaultValue("30m") Duration emitterTimeout,
        @DurationMin(seconds = 1) @DefaultValue("5s") Duration retryAfter) {}
