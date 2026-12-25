package dev.transitfeed.console.application.records;

import dev.transitfeed.console.domain.records.StopEventRecord;
import java.util.List;

/** What is held of one Vehicle: anything heard from it counts as heard, and halts are newest last. */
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
