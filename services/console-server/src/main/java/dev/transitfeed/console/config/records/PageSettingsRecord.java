package dev.transitfeed.console.config.records;

import jakarta.validation.constraints.Pattern;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * The origins of the pages served from elsewhere, whose requests the API answers: {@code url} is the
 * environment's own page, {@code extraOrigins} are others, space-separated. The patterns refuse a path
 * and a wildcard, which no request's Origin would match.
 */
public record PageSettingsRecord(
        @Pattern(regexp = "^(https?://[A-Za-z0-9.-]+(:[0-9]+)?)?$") @DefaultValue("") String url,
        @Pattern(regexp = "^(https?://[A-Za-z0-9.-]+(:[0-9]+)?)?( https?://[A-Za-z0-9.-]+(:[0-9]+)?)*$")
                @DefaultValue("")
                String extraOrigins) {}
