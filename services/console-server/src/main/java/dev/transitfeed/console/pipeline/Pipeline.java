package dev.transitfeed.console.pipeline;

import dev.transitfeed.console.model.Origin;
import dev.transitfeed.console.model.PositionReport;
import dev.transitfeed.console.pipeline.parsing.VehiclePositionMapper;
import dev.transitfeed.events.VehiclePosition;
import java.util.function.Consumer;

/** The path from one consumed record to its hand-off: parse, then deliver. */
public final class Pipeline {

    private final VehiclePositionMapper mapper = new VehiclePositionMapper();
    private final Consumer<PositionReport> remember;
    private final Consumer<PositionReport> publish;

    public Pipeline(Consumer<PositionReport> remember, Consumer<PositionReport> publish) {
        this.remember = remember;
        this.publish = publish;
    }

    /** A record without coordinates is skipped. */
    public void run(VehiclePosition record, Origin origin) {
        mapper.toDomain(record).ifPresent(report -> Deliver.deliver(report, origin, remember, publish));
    }
}
