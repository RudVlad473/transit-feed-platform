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

    /**
     * The recent positions kept for the backlog frame that opens every connection.
     *
     * <p>The window and the point cap are lower-bounded by {@code project.toml} [trail]
     * {@code seconds} and {@code max_points}: the client trims to those itself, and the server does
     * not parse TOML. {@code minPointSpacing} is the minimum time between two kept points of one
     * vehicle; 0s keeps every report.
     *
     * <p>The 3s default of {@code minPointSpacing} comes from a frame captured on the live stream on
     * 2026-11-29 (418 vehicles, about 615 reports per second): kept at every report the frame had
     * 78,202 points and 2,847,346 bytes, and at 3s it has 18,998 points and 714,508 bytes (computed
     * offline from the capture). A client at 1 Mbit/s takes about 1.25 MB in {@code stream.send-timeout}
     * (10s), which 3s keeps the frame under even at the 810 reports per second that was assumed for
     * the daytime; 2s (975,397 bytes) would not. The spacing stays far below {@code project.toml}
     * trail {@code max_gap_seconds} (10), so the client does not break a trail at it, and the first
     * tick moves the playhead forward by up to the spacing once.
     *
     * <p>{@code maxHeldPoints} bounds the memory of connections that are opening: each holds a copy
     * of the snapshot until its backlog is sent, and a connection that would take the total past it
     * is refused with 503, as one past {@code stream.max-emitters} is.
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
