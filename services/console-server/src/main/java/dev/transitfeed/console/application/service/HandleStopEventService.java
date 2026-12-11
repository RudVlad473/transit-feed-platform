package dev.transitfeed.console.application.service;

import dev.transitfeed.console.application.port.inbound.HandleStopEventPort;
import dev.transitfeed.console.application.port.outbound.PublishHaltPort;
import dev.transitfeed.console.application.port.outbound.RememberHaltPort;
import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.console.domain.records.StopEventRecord;

/** Delivers one stop event: a history event is remembered, a live one is published. */
public final class HandleStopEventService implements HandleStopEventPort {

    private final RememberHaltPort remember;
    private final PublishHaltPort publish;

    public HandleStopEventService(RememberHaltPort remember, PublishHaltPort publish) {
        this.remember = remember;
        this.publish = publish;
    }

    @Override
    public void handle(StopEventRecord event, OriginEnum origin) {
        switch (origin) {
            case HISTORY -> remember.remember(event);
            case LIVE -> publish.publish(event);
        }
    }
}
