package dev.transitfeed.console.config;

import dev.transitfeed.console.adapter.inbound.kafka.StageAgeMetrics;
import dev.transitfeed.console.adapter.inbound.kafka.VehicleReportConsumer;
import dev.transitfeed.console.adapter.outbound.stream.VehicleStreamBroadcaster;
import dev.transitfeed.console.application.StreamBacklogBuffer;
import dev.transitfeed.console.application.port.inbound.HandlePositionReportPort;
import dev.transitfeed.console.application.port.inbound.HandleStopEventPort;
import dev.transitfeed.console.application.service.HandlePositionReportService;
import dev.transitfeed.console.application.service.HandleStopEventService;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
public class ReportIntakeConfig {

    @Bean
    HandlePositionReportPort handlePositionReportPort(
            StreamBacklogBuffer streamBacklog, VehicleStreamBroadcaster broadcaster) {
        return new HandlePositionReportService(streamBacklog, broadcaster);
    }

    @Bean
    HandleStopEventPort handleStopEventPort(
            StreamBacklogBuffer streamBacklog, VehicleStreamBroadcaster broadcaster) {
        return new HandleStopEventService(streamBacklog, broadcaster);
    }

    @Bean
    VehicleReportConsumer vehiclePositionConsumer(
            PlatformSettingsRecord settings,
            HandlePositionReportPort handlePositionReport,
            HandleStopEventPort handleStopEvent,
            StageAgeMetrics observer) {
        return new VehicleReportConsumer(settings, handlePositionReport, handleStopEvent, observer);
    }
}
