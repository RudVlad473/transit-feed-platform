package dev.transitfeed.console.config.records;

import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.bind.DefaultValue;

public record KafkaSettingsRecord(
        @NotBlank String bootstrapServers,
        @NotBlank String schemaRegistryUrl,
        @NotBlank @DefaultValue("hfp.vehicle-position.clean.v1") String vehiclePositionTopic,
        @NotBlank @DefaultValue("hfp.stop-event.v1") String stopEventTopic,
        @DefaultValue("true") boolean consumerAutoStart) {}
