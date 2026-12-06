package dev.transitfeed.console.config;

import dev.transitfeed.console.adapters.stream.VehicleStreamBroadcaster;
import dev.transitfeed.console.application.RecentPositionsBuffer;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Builds the broadcaster with its own executors, deliberately not beans (ADR 0009). */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(PlatformSettings.class)
public class BroadcastConfig {

    @Bean
    VehicleStreamBroadcaster vehicleStreamBroadcaster(PlatformSettings settings) {
        ScheduledExecutorService scheduler =
                Executors.newSingleThreadScheduledExecutor(
                        Thread.ofPlatform().name("stream-scheduler").daemon().factory());
        PlatformSettings.Backlog backlog = settings.backlog();
        return new VehicleStreamBroadcaster(
                settings.stream(),
                new RecentPositionsBuffer(backlog.window(), backlog.maxPointsPerVehicle(), backlog.minPointSpacing()),
                backlog.maxHeldPoints(),
                Executors.newVirtualThreadPerTaskExecutor(),
                scheduler);
    }
}
