package dev.transitfeed.console.application.port.outbound;

import dev.transitfeed.console.domain.records.StopEventRecord;

/** What a use case needs from outside to tell the viewers of a halt change that a live stop event makes. */
public interface PublishHaltPort {

    void publish(StopEventRecord event);
}
