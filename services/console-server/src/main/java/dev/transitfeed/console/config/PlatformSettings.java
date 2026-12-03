package dev.transitfeed.console.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.time.Duration;
import org.hibernate.validator.constraints.time.DurationMin;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

/** Every setting of console-server, kebab-case under {@code platform.}; nothing else reads the environment. */
@Validated
@ConfigurationProperties("platform")
public record PlatformSettings(
        @Valid @NotNull Kafka kafka,
        @Valid @NotNull @DefaultValue Stream stream,
        @Valid @NotNull @DefaultValue Backlog backlog,
        @NotBlank @DefaultValue("/srv/console-client") String clientAssetsDir,
        @Valid @NotNull @DefaultValue Csp csp) {

    public record Kafka(
            @NotBlank String bootstrapServers,
            @NotBlank String schemaRegistryUrl,
            @NotBlank @DefaultValue("hfp.vehicle-position.v1") String vehiclePositionTopic,
            @DefaultValue("true") boolean consumerAutoStart) {}

    public record Stream(
            @Min(1) @DefaultValue("500") int maxEmitters,
            @Min(1) @DefaultValue("256") int queueCapacity,
            @DurationMin(millis = 1) @DefaultValue("15s") Duration heartbeatInterval,
            @Min(1) @DefaultValue("8") int sendPoolSize,
            @DurationMin(millis = 1) @DefaultValue("10s") Duration sendTimeout,
            @DurationMin(millis = 1) @DefaultValue("30m") Duration emitterTimeout) {}

    /** The recent positions kept for the backlog frame that opens every connection.
     *
     * <p>{@code minPointSpacing} is the least time between two kept points of a vehicle (0s keeps all);
     * {@code maxHeldPoints} bounds the snapshots held by opening connections, past which one gets 503.
     * The defaults' measurement and the {@code project.toml} lower bounds: ADR 0009.
     */
    public record Backlog(
            @DurationMin(seconds = 1) @DefaultValue("3m") Duration window,
            @Min(1) @DefaultValue("300") int maxPointsPerVehicle,
            @DurationMin(millis = 0) @DefaultValue("3s") Duration minPointSpacing,
            @Min(1) @DefaultValue("1000000") long maxHeldPoints) {}

    /**
     * Origins added to the connect, image and font directives, space-separated. The pattern keeps a
     * value from carrying a directive separator into the header.
     */
    public record Csp(
            @Pattern(regexp = "^(https?://[A-Za-z0-9.-]+(:[0-9]+)?)?( https?://[A-Za-z0-9.-]+(:[0-9]+)?)*$")
                    @DefaultValue("")
                    String extraOrigins) {}
}
