package dev.transitfeed.console.application.service;

import dev.transitfeed.console.application.StreamBacklogBuffer;
import dev.transitfeed.console.application.port.inbound.HandleStopEventPort;
import dev.transitfeed.console.application.port.outbound.PublishHaltPort;
import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.console.domain.records.StopEventRecord;
import java.time.Duration;
import java.time.Instant;

/**
 * Delivers one stop event: its Event time is capped, it is applied to the backlog's halts, and the change it
 * makes is sent on when it is live.
 */
public final class HandleStopEventService implements HandleStopEventPort {

    private final StreamBacklogBuffer backlog;
    private final PublishHaltPort publish;
    private final Duration maxEventAhead;

    public HandleStopEventService(StreamBacklogBuffer backlog, PublishHaltPort publish, Duration maxEventAhead) {
        this.backlog = backlog;
        this.publish = publish;
        this.maxEventAhead = maxEventAhead;
    }

    @Override
    public void handle(StopEventRecord event, OriginEnum origin) {
        StopEventRecord capped = capped(event);
        switch (origin) {
            case HISTORY -> backlog.keep(capped);
            case LIVE -> backlog.keepThen(capped, publish::publish);
        }
    }

    /** Uncapped, one Vehicle clock far ahead would sweep every other Vehicle out of the halted state. */
    private StopEventRecord capped(StopEventRecord event) {
        Instant latest = event.ingestTime().plus(maxEventAhead);
        if (!event.eventTime().isAfter(latest)) {
            return event;
        }
        return new StopEventRecord(
                event.vehicle(),
                event.type(),
                event.mode(),
                latest,
                event.ingestTime(),
                event.latitude(),
                event.longitude());
    }
}
