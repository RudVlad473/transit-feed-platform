package dev.transitfeed.console.application.service;

import dev.transitfeed.console.application.StreamBacklogBuffer;
import dev.transitfeed.console.application.port.inbound.HandleStopEventPort;
import dev.transitfeed.console.application.port.outbound.PublishHaltPort;
import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.console.domain.records.StopEventRecord;

/** Delivers one stop event: it is applied to the backlog's halts, and the change it makes is sent on when it is live. */
public final class HandleStopEventService implements HandleStopEventPort {

    private final StreamBacklogBuffer backlog;
    private final PublishHaltPort publish;

    public HandleStopEventService(StreamBacklogBuffer backlog, PublishHaltPort publish) {
        this.backlog = backlog;
        this.publish = publish;
    }

    @Override
    public void handle(StopEventRecord event, OriginEnum origin) {
        switch (origin) {
            case HISTORY -> backlog.keep(event);
            case LIVE -> backlog.keepThen(event, publish::publish);
        }
    }
}
