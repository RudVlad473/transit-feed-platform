package dev.transitfeed.console.adapter.outbound.history.records;

import com.fasterxml.jackson.annotation.JsonProperty;
import dev.transitfeed.console.application.records.HistoryMomentRecord;
import java.time.Instant;
import java.util.List;

/** The history reader's answer, contracts/history-moment.schema.json field for field. */
public record ReaderMomentRecord(
        @JsonProperty("at") Instant at,
        @JsonProperty("vehicles") List<ReaderVehicleRecord> vehicles,
        @JsonProperty("halts") List<ReaderHaltRecord> halts,
        @JsonProperty("ended_halts") List<ReaderEndedHaltRecord> endedHalts) {

    public HistoryMomentRecord toMoment() {
        return new HistoryMomentRecord(
                at,
                vehicles.stream().map(ReaderVehicleRecord::toTrail).toList(),
                halts.stream().map(ReaderHaltRecord::toHalt).toList(),
                endedHalts.stream().map(ReaderEndedHaltRecord::toEndedHalt).toList());
    }
}
