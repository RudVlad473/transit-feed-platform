package dev.transitfeed.console.config.records;

import jakarta.validation.constraints.Pattern;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Origins added to the connect, image and font directives, space-separated. The pattern keeps a
 * value from carrying a directive separator into the header.
 */
public record CspSettingsRecord(
        @Pattern(regexp = "^(https?://[A-Za-z0-9.-]+(:[0-9]+)?)?( https?://[A-Za-z0-9.-]+(:[0-9]+)?)*$")
                @DefaultValue("")
                String extraOrigins) {}
