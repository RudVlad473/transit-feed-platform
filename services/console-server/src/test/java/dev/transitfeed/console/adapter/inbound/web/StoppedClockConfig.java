package dev.transitfeed.console.adapter.inbound.web;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/** A clock that stands still. {@code @TestConfiguration} keeps it out of component scanning, so only a test that imports it gets it. */
@TestConfiguration(proxyBeanMethods = false)
class StoppedClockConfig {

    @Bean
    @Primary
    Clock clockStoppedAtSix() {
        return Clock.fixed(Instant.parse("2026-12-07T18:00:00.123Z"), ZoneOffset.UTC);
    }
}
