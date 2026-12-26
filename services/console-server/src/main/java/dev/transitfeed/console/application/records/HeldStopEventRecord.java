package dev.transitfeed.console.application.records;

import dev.transitfeed.console.domain.records.StopEventRecord;
import java.util.List;

/** What is held of one Vehicle. lastHeardMillis: newest time of any report, not only a stop event. halts: newest last. */
public record HeldStopEventRecord(StopEventRecord newest, long lastHeardMillis, List<HeldHaltRecord> halts) {

    public HeldStopEventRecord heardAt(long millis) {
        return new HeldStopEventRecord(newest, Math.max(millis, lastHeardMillis), halts);
    }

    public HeldStopEventRecord withoutHaltsClosedBefore(long millis) {
        return new HeldStopEventRecord(
                newest,
                lastHeardMillis,
                halts.stream().filter(halt -> !halt.isClosedBefore(millis)).toList());
    }
}
