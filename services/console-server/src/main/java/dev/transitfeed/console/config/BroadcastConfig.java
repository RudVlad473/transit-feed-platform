package dev.transitfeed.console.config;

import dev.transitfeed.console.adapter.outbound.stream.VehicleStreamBroadcaster;
import dev.transitfeed.console.application.HaltedVehiclesBuffer;
import dev.transitfeed.console.application.RecentPositionsBuffer;
import dev.transitfeed.console.config.records.BacklogSettingsRecord;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Builds the broadcaster with its own executors, deliberately not beans (ADR 0009). */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(PlatformSettingsRecord.class)
public class BroadcastConfig {

    @Bean
    VehicleStreamBroadcaster vehicleStreamBroadcaster(PlatformSettingsRecord settings) {
        ScheduledExecutorService scheduler =
                Executors.newSingleThreadScheduledExecutor(
                        Thread.ofPlatform().name("stream-scheduler").daemon().factory());
        BacklogSettingsRecord backlog = settings.backlog();
        return new VehicleStreamBroadcaster(
                settings.stream(),
                new RecentPositionsBuffer(backlog.window(), backlog.maxPointsPerVehicle(), backlog.minPointSpacing()),
                new HaltedVehiclesBuffer(backlog.window()),
                backlog.maxHeldPoints(),
                Executors.newVirtualThreadPerTaskExecutor(),
                scheduler);
    }
}
