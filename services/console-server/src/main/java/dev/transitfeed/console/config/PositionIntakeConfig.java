package dev.transitfeed.console.config;

import dev.transitfeed.console.adapter.in.kafka.StageAgeMetrics;
import dev.transitfeed.console.adapter.in.kafka.VehiclePositionConsumer;
import dev.transitfeed.console.adapter.out.stream.VehicleStreamBroadcaster;
import dev.transitfeed.console.application.port.in.HandlePositionReportPort;
import dev.transitfeed.console.application.port.in.HandleStopEventPort;
import dev.transitfeed.console.application.service.HandlePositionReportService;
import dev.transitfeed.console.application.service.HandleStopEventService;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
public class PositionIntakeConfig {

    @Bean
    HandlePositionReportPort handlePositionReportPort(VehicleStreamBroadcaster broadcaster) {
        return new HandlePositionReportService(broadcaster, broadcaster);
    }

    @Bean
    HandleStopEventPort handleStopEventPort(VehicleStreamBroadcaster broadcaster) {
        return new HandleStopEventService(broadcaster, broadcaster);
    }

    @Bean
    VehiclePositionConsumer vehiclePositionConsumer(
            PlatformSettingsRecord settings,
            HandlePositionReportPort handlePositionReport,
            HandleStopEventPort handleStopEvent,
            StageAgeMetrics observer) {
        return new VehiclePositionConsumer(settings, handlePositionReport, handleStopEvent, observer);
    }
}
