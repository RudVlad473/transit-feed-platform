package dev.transitfeed.console.adapter.outbound.stream;

import dev.transitfeed.console.adapter.outbound.stream.enums.StreamEventNameEnum;
import dev.transitfeed.console.adapter.outbound.stream.records.BacklogStreamItemRecord;
import dev.transitfeed.console.adapter.outbound.stream.records.HaltStreamItemRecord;
import dev.transitfeed.console.adapter.outbound.stream.records.HeartbeatStreamItemRecord;
import dev.transitfeed.console.adapter.outbound.stream.records.PositionStreamItemRecord;
import dev.transitfeed.console.adapter.outbound.stream.records.StreamItem;
import dev.transitfeed.console.adapter.outbound.stream.records.VehicleBacklogEventRecord;
import dev.transitfeed.console.config.records.StreamSettingsRecord;
import java.io.IOException;
import java.util.ArrayDeque;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** One browser connection. */
final class StreamSubscriber {

    private static final Logger LOG = LoggerFactory.getLogger(StreamSubscriber.class);

    final SseEmitter emitter;

    private final StreamSettingsRecord settings;
    private final Set<StreamSubscriber> subscribers;
    private final AtomicInteger subscriberCount;
    /** Points of snapshots that connections hold and have not finished sending; shared with the broadcaster. */
    private final AtomicLong backlogPointsHeld;
    private final ExecutorService sendExecutor;
    private final Semaphore sendPermits;
    private final long createdNanos = System.nanoTime();
    private final ArrayDeque<StreamItem> queue = new ArrayDeque<>();
    /** Sent before the queue's items and kept out of it, so overflow cannot drop it; guarded by {@code queue}. */
    private @Nullable BacklogStreamItemRecord pendingBacklog;
    /** This subscriber's share of {@link #backlogPointsHeld}, given back once its backlog is sent or it ends. */
    private final AtomicLong heldBacklogPoints = new AtomicLong();
    private final AtomicBoolean draining = new AtomicBoolean();
    private final AtomicBoolean released = new AtomicBoolean();
    private final AtomicBoolean abandoned = new AtomicBoolean();
    private volatile boolean opened;
    private volatile @Nullable SendPermitLease inFlight;

    StreamSubscriber(
            StreamSettingsRecord settings,
            BacklogStreamItemRecord backlog,
            long snapshotPoints,
            Set<StreamSubscriber> subscribers,
            AtomicInteger subscriberCount,
            AtomicLong backlogPointsHeld,
            ExecutorService sendExecutor,
            Semaphore sendPermits) {
        this.settings = settings;
        this.subscribers = subscribers;
        this.subscriberCount = subscriberCount;
        this.backlogPointsHeld = backlogPointsHeld;
        this.sendExecutor = sendExecutor;
        this.sendPermits = sendPermits;
        this.emitter = new OpeningSseEmitter(settings.emitterTimeout().toMillis(), this::responseAttached);
        pendingBacklog = backlog;
        heldBacklogPoints.set(snapshotPoints);
        emitter.onCompletion(this::release);
        emitter.onError(failure -> release());
        emitter.onTimeout(
                () -> {
                    release();
                    emitter.complete();
                });
    }

    /** Runs when the container is about to attach the response: from now on sends may start. */
    private void responseAttached() {
        opened = true;
        if (!isEmpty()) {
            startDrainIfIdle();
        }
    }

    void enqueue(StreamItem item) {
        if (released.get()) {
            return;
        }
        synchronized (queue) {
            if (queue.size() >= settings.queueCapacity()) {
                queue.pollFirst();
            }
            queue.addLast(item);
        }
        if (opened) {
            startDrainIfIdle();
        }
    }

    /** Gives back the subscriber's slot; called once the connection has really ended. */
    void release() {
        if (released.compareAndSet(false, true)) {
            subscribers.remove(this);
            subscriberCount.decrementAndGet();
            freeBacklogPoints();
        }
    }

    private void freeBacklogPoints() {
        long held = heldBacklogPoints.getAndSet(0);
        backlogPointsHeld.addAndGet(-held);
    }

    void finish() {
        release();
        try {
            // complete() waits for the emitter's write lock, which a stuck send holds.
            sendExecutor.execute(this::complete);
        } catch (RejectedExecutionException alreadyStopped) {
            LOG.debug("executor already stopped while ending a stream", alreadyStopped);
        }
    }

    void abandonIfStalled(long now) {
        if (!opened && now - createdNanos >= settings.sendTimeout().toNanos()) {
            // The container never attached a response, so no callback will give the slot back.
            LOG.warn("a stream was not opened within {}; releasing its slot", settings.sendTimeout());
            finish();
            return;
        }
        SendPermitLease flight = inFlight;
        if (flight == null
                || now - flight.startedNanos() < settings.sendTimeout().toNanos()
                || !abandoned.compareAndSet(false, true)) {
            return;
        }
        flight.release();
        LOG.warn("a send exceeded {}; closing that client's stream", settings.sendTimeout());
        try {
            sendExecutor.execute(() -> completeWithError(new IOException("send exceeded the send timeout")));
        } catch (RejectedExecutionException alreadyStopped) {
            LOG.debug("executor already stopped while closing a stalled stream", alreadyStopped);
        }
    }

    private void complete() {
        try {
            emitter.complete();
        } catch (IllegalStateException alreadyCompleted) {
            LOG.debug("the stream was already completed", alreadyCompleted);
        }
    }

    /** The container refuses to complete a request it has already completed; that is not a failure here. */
    private void completeWithError(Throwable failure) {
        try {
            emitter.completeWithError(failure);
        } catch (IllegalStateException alreadyCompleted) {
            LOG.debug("the stream was already completed", alreadyCompleted);
        }
    }

    private void startDrainIfIdle() {
        if (draining.compareAndSet(false, true)) {
            try {
                sendExecutor.execute(this::drain);
            } catch (RejectedExecutionException alreadyStopped) {
                release();
            }
        }
    }

    private void drain() {
        while (true) {
            StreamItem item = poll();
            if (item == null) {
                draining.set(false);
                // An item may have arrived between the empty poll and clearing the flag.
                if (isEmpty() || !draining.compareAndSet(false, true)) {
                    return;
                }
                continue;
            }
            if (!send(item)) {
                return;
            }
        }
    }

    private @Nullable StreamItem poll() {
        synchronized (queue) {
            BacklogStreamItemRecord backlog = pendingBacklog;
            if (backlog != null) {
                pendingBacklog = null;
                return backlog;
            }
            return queue.pollFirst();
        }
    }

    private boolean isEmpty() {
        synchronized (queue) {
            return pendingBacklog == null && queue.isEmpty();
        }
    }

    /** Returns false when this subscriber is finished and its drain must end. */
    private boolean send(StreamItem item) {
        if (released.get() || abandoned.get()) {
            return false;
        }
        try {
            sendPermits.acquire();
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            release();
            return false;
        }
        SendPermitLease flight = new SendPermitLease(sendPermits);
        inFlight = flight;
        try {
            emitter.send(toFrame(item));
            return !abandoned.get();
        } catch (IOException | IllegalStateException failure) {
            LOG.debug("send failed, dropping the subscriber", failure);
            release();
            completeWithError(failure);
            return false;
        } finally {
            inFlight = null;
            flight.release();
            if (item instanceof BacklogStreamItemRecord) {
                freeBacklogPoints();
            }
        }
    }

    private SseEmitter.SseEventBuilder toFrame(StreamItem item) {
        return switch (item) {
            case PositionStreamItemRecord position ->
                    SseEmitter.event()
                            .name(StreamEventNameEnum.VEHICLE_POSITION.wireName())
                            .data(position.event(), MediaType.APPLICATION_JSON);
            case HaltStreamItemRecord halt ->
                    SseEmitter.event()
                            .name(StreamEventNameEnum.VEHICLE_HALT.wireName())
                            .data(halt.event(), MediaType.APPLICATION_JSON);
            case BacklogStreamItemRecord backlog ->
                    SseEmitter.event()
                            .name(StreamEventNameEnum.VEHICLE_BACKLOG.wireName())
                            .data(
                                    VehicleBacklogEventRecord.from(backlog.snapshot(), backlog.halts()),
                                    MediaType.APPLICATION_JSON);
            case HeartbeatStreamItemRecord heartbeat -> SseEmitter.event().comment("heartbeat");
        };
    }
}
