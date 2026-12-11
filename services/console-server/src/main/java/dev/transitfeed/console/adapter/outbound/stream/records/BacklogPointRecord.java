package dev.transitfeed.console.adapter.outbound.stream.records;

import com.fasterxml.jackson.annotation.JsonValue;
import java.util.List;

/** Written as the array [time_ms, latitude, longitude], so no property names repeat per point. */
public record BacklogPointRecord(long timeMillis, double latitude, double longitude) {

    @JsonValue
    List<Number> asArray() {
        return List.of(timeMillis, latitude, longitude);
    }
}
