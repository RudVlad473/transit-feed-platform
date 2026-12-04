package dev.transitfeed.console.pipeline;

import dev.transitfeed.console.model.Origin;
import dev.transitfeed.console.model.PositionReport;
import java.util.function.Consumer;

/** History is only remembered for the backlog; a live report is published. */
final class Deliver {

    private Deliver() {}

    static void deliver(
            PositionReport report,
            Origin origin,
            Consumer<PositionReport> remember,
            Consumer<PositionReport> publish) {
        switch (origin) {
            case HISTORY -> remember.accept(report);
            case LIVE -> publish.accept(report);
        }
    }
}
