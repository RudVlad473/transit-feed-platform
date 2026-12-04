package dev.transitfeed.console.config;

import dev.transitfeed.console.adapters.kafka.StageAgeObserver;
import dev.transitfeed.console.adapters.kafka.VehiclePositionConsumer;
import dev.transitfeed.console.adapters.stream.VehicleStreamBroadcaster;
import dev.transitfeed.console.pipeline.Pipeline;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
public class PipelineConfig {

    @Bean
    Pipeline pipeline(VehicleStreamBroadcaster broadcaster) {
        return new Pipeline(broadcaster::remember, broadcaster::publish);
    }

    @Bean
    VehiclePositionConsumer vehiclePositionConsumer(
            PlatformSettings settings, Pipeline pipeline, StageAgeObserver observer) {
        return new VehiclePositionConsumer(settings, pipeline::run, observer);
    }
}
