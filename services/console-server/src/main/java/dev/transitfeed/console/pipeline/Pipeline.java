package dev.transitfeed.console.pipeline;

import dev.transitfeed.console.model.Origin;
import dev.transitfeed.console.model.PositionReport;
import dev.transitfeed.events.VehiclePosition;
import java.util.function.Consumer;

/** The path from one consumed record to its hand-off. */
public final class Pipeline {

    public Pipeline(Consumer<PositionReport> remember, Consumer<PositionReport> publish) {}

    public void run(VehiclePosition record, Origin origin) {}
}
