package dev.transitfeed.console.config;

import dev.transitfeed.console.domain.RecentPositions;
import dev.transitfeed.console.stream.VehicleStreamBroadcaster;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Builds the broadcaster with its own executors. They are not beans: a bean of type Executor would
 * make Spring Boot drop its application task executor, which Spring MVC looks up by name.
 */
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
                new RecentPositions(backlog.window(), backlog.maxPointsPerVehicle(), backlog.minPointSpacing()),
                backlog.maxHeldPoints(),
                Executors.newVirtualThreadPerTaskExecutor(),
                scheduler);
    }
}
