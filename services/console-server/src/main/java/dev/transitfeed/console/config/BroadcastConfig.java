package dev.transitfeed.console.config;

import dev.transitfeed.console.adapter.outbound.stream.VehicleStreamBroadcaster;
import dev.transitfeed.console.application.HaltedVehiclesBuffer;
import dev.transitfeed.console.application.RecentPositionsBuffer;
import dev.transitfeed.console.application.StreamBacklogBuffer;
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
    StreamBacklogBuffer streamBacklogBuffer(PlatformSettingsRecord settings) {
        BacklogSettingsRecord backlog = settings.backlog();
        return new StreamBacklogBuffer(
                new RecentPositionsBuffer(
                        backlog.retention(),
                        backlog.window(),
                        backlog.maxPointsPerVehicle(),
                        backlog.minPointSpacing(),
                        backlog.vehicleAgeLimit()),
                new HaltedVehiclesBuffer(backlog.retention(), backlog.window()));
    }

    @Bean
    VehicleStreamBroadcaster vehicleStreamBroadcaster(PlatformSettingsRecord settings, StreamBacklogBuffer streamBacklog) {
        ScheduledExecutorService scheduler =
                Executors.newSingleThreadScheduledExecutor(
                        Thread.ofPlatform().name("stream-scheduler").daemon().factory());
        return new VehicleStreamBroadcaster(
                settings.stream(),
                streamBacklog,
                settings.backlog().maxHeldPoints(),
                Executors.newVirtualThreadPerTaskExecutor(),
                scheduler);
    }
}
