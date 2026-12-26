package dev.transitfeed.console.testsupport;

import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

/** Binds and validates the service's settings as it does at start-up, and nothing else of the service. */
@EnableConfigurationProperties(PlatformSettingsRecord.class)
public class BoundSettingsContext {}
