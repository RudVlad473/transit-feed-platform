package dev.transitfeed.console.testsupport;

import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import java.util.HashMap;
import java.util.Map;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.context.properties.source.MapConfigurationPropertySource;

/** Settings bound as the service binds them, from the defaults and the properties given. */
public final class PlatformSettingsFactory {

    private PlatformSettingsFactory() {}

    public static PlatformSettingsRecord create(Map<String, String> properties) {
        Map<String, String> all = new HashMap<>(Map.of(
                "platform.kafka.bootstrap-servers", "localhost:9092",
                "platform.kafka.schema-registry-url", "http://localhost:8081"));
        all.putAll(properties);
        return new Binder(new MapConfigurationPropertySource(all))
                .bind("platform", PlatformSettingsRecord.class)
                .get();
    }
}
