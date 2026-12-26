package dev.transitfeed.console.config.records;

import dev.transitfeed.eventlog.records.ConsumerTimingSettingsRecord;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

/** Every setting of console-server, kebab-case under {@code platform.}; nothing else reads the environment. */
@Validated
@ConfigurationProperties("platform")
public record PlatformSettingsRecord(
        @Valid @NotNull KafkaSettingsRecord kafka,
        @Valid @NotNull @DefaultValue StreamSettingsRecord stream,
        @Valid @NotNull @DefaultValue BacklogSettingsRecord backlog,
        @Valid @NotNull @DefaultValue StopEventSettingsRecord stopEvent,
        @Valid @NotNull @DefaultValue ConsumerTimingSettingsRecord consumerTiming,
        @Valid @NotNull @DefaultValue HistorySettingsRecord history,
        @NotBlank @DefaultValue("/srv/console-client") String clientAssetsDir,
        @Valid @NotNull @DefaultValue CspSettingsRecord csp,
        @Valid @NotNull @DefaultValue PageSettingsRecord page) {}
