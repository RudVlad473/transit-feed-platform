package dev.transitfeed.console.application.port.inbound;

/** What a driving adapter tells the application about its read of the recent history. */
public interface FollowReplayPort {

    /**
     * False when a replay begins, from when what is kept may miss reports; true once that replay has
     * been read whole.
     */
    void replayReadWhole(boolean isReadWhole);
}
