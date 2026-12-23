package dev.transitfeed.console.adapter.inbound.web.records;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.application.records.HistoryMomentRecord;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** The answer of contracts/history-moment.schema.json, field for field. */
@JsonInclude(JsonInclude.Include.ALWAYS)
public record HistoryMomentResponseRecord(
        @JsonProperty("at") Instant at,
        @JsonProperty("vehicles") List<MomentVehicleRecord> vehicles,
        @JsonProperty("halts") List<MomentHaltRecord> halts,
        @JsonProperty("ended_halts") List<MomentEndedHaltRecord> endedHalts) {

    public static HistoryMomentResponseRecord from(HistoryMomentRecord moment) {
        return new HistoryMomentResponseRecord(
                moment.at(),
                moment.vehicles().stream().map(MomentVehicleRecord::from).toList(),
                moment.halts().stream().map(MomentHaltRecord::from).flatMap(Optional::stream).toList(),
                moment.endedHalts().stream().map(MomentEndedHaltRecord::from).toList());
    }
}
