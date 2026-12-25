package dev.transitfeed.console.config;

import dev.transitfeed.console.adapter.inbound.kafka.VehicleReportHandler;
import dev.transitfeed.console.adapter.outbound.stream.VehicleStreamBroadcaster;
import dev.transitfeed.console.application.StreamBacklogBuffer;
import dev.transitfeed.console.application.port.inbound.FollowReplayPort;
import dev.transitfeed.console.application.port.inbound.HandlePositionReportPort;
import dev.transitfeed.console.application.port.inbound.HandleStopEventPort;
import dev.transitfeed.console.application.port.inbound.ObserveStageAgePort;
import dev.transitfeed.console.application.port.outbound.RecordStageAgePort;
import dev.transitfeed.console.application.service.HandlePositionReportService;
import dev.transitfeed.console.application.service.HandleStopEventService;
import dev.transitfeed.console.application.service.ObserveStageAgeService;
import dev.transitfeed.console.config.records.KafkaSettingsRecord;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import dev.transitfeed.eventlog.ReplayingConsumer;
import java.util.List;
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
            PlatformSettingsRecord settings, StreamBacklogBuffer streamBacklog, VehicleStreamBroadcaster broadcaster) {
        return new HandleStopEventService(streamBacklog, broadcaster, settings.stopEvent().maxEventAhead());
    }

    @Bean
    ObserveStageAgePort observeStageAgePort(RecordStageAgePort recordStageAge) {
        return new ObserveStageAgeService(recordStageAge);
    }

    @Bean
    VehicleReportHandler vehicleReportHandler(
            HandlePositionReportPort handlePositionReport,
            HandleStopEventPort handleStopEvent,
            ObserveStageAgePort observeStageAge,
            FollowReplayPort followReplay) {
        return new VehicleReportHandler(handlePositionReport, handleStopEvent, observeStageAge, followReplay);
    }

    @Bean
    ReplayingConsumer replayingConsumer(PlatformSettingsRecord settings, VehicleReportHandler handler) {
        KafkaSettingsRecord kafka = settings.kafka();
        return new ReplayingConsumer(
                kafka.bootstrapServers(),
                kafka.schemaRegistryUrl(),
                List.of(kafka.vehiclePositionTopic(), kafka.stopEventTopic()),
                settings.backlog().retention(),
                kafka.consumerAutoStart(),
                settings.consumerTiming(),
                handler);
    }
}
