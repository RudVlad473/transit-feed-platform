package dev.transitfeed.console.config;

import dev.transitfeed.console.adapter.in.kafka.StageAgeMetrics;
import dev.transitfeed.console.adapter.in.kafka.VehiclePositionConsumer;
import dev.transitfeed.console.adapters.stream.VehicleStreamBroadcaster;
import dev.transitfeed.console.application.port.in.HandlePositionReportPort;
import dev.transitfeed.console.application.service.HandlePositionReportService;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
public class PositionIntakeConfig {

    @Bean
    HandlePositionReportPort handlePositionReportPort(VehicleStreamBroadcaster broadcaster) {
        return new HandlePositionReportService(broadcaster::remember, broadcaster::publish);
    }

    @Bean
    VehiclePositionConsumer vehiclePositionConsumer(
            PlatformSettingsRecord settings, HandlePositionReportPort handlePositionReport, StageAgeMetrics observer) {
        return new VehiclePositionConsumer(settings, handlePositionReport, observer);
    }
}
