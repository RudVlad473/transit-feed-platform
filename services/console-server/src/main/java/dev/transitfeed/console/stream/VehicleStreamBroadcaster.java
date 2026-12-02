package dev.transitfeed.console.stream;

import dev.transitfeed.console.config.PlatformSettings;
import dev.transitfeed.console.domain.PositionReport;
import dev.transitfeed.console.domain.RecentPositions;
import java.io.IOException;
import java.util.ArrayDeque;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.SmartLifecycle;
import org.springframework.http.MediaType;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Fans position events out to browsers over server-sent events with the disciplines of ADR 0009.
 *
 * <p>The first event of every connection is one backlog frame, a snapshot of the recent positions
 * of every vehicle. {@link #publish}, {@link #remember} and {@link #subscribe} take one lock, so a
 * snapshot and the subscriber's registration are one step: a report is either in the snapshot or
 * enqueued behind it, never neither and never before it. The snapshot is held outside the bounded
 * queue, so overflow of live items cannot discard it.
 *
 * <p>Each subscriber owns a bounded queue that drops its oldest item when full (a position is
 * superseded by the next one), and at most one drain runs for it, which serialises its sends. Drains
 * run on virtual threads; a semaphore holds the number of sends in flight at {@code send-pool-size}.
 * A send that exceeds {@code send-timeout} gives its permit back and closes that client's stream, so
 * one client that never reads cannot delay another. The cap on subscribers is released only when
 * the connection has really ended.
 */
public class VehicleStreamBroadcaster implements SmartLifecycle {

    private static final Logger LOG = LoggerFactory.getLogger(VehicleStreamBroadcaster.class);

    /**
     * What a subscriber sends. The set is closed: the switch that turns an item into an SSE event
     * has no default label, so a further kind of item breaks the build.
     */
    public sealed interface StreamItem {

        record PositionItem(VehiclePositionEvent event) implements StreamItem {}

        record BacklogItem(List<RecentPositions.VehicleTrail> snapshot) implements StreamItem {}

        record HeartbeatItem() implements StreamItem {}
    }

    /** Thrown by {@link #subscribe()} when {@code max-emitters} connections are already open. */
    public static final class CapacityExceededException extends RuntimeException {

        private static final long serialVersionUID = 1L;

        CapacityExceededException(int maxEmitters) {
            this("the stream already has " + maxEmitters + " subscribers");
        }

        CapacityExceededException(String message) {
            super(message);
        }
    }

    private static final StreamItem.HeartbeatItem HEARTBEAT = new StreamItem.HeartbeatItem();

    private final PlatformSettings.Stream settings;
    private final RecentPositions history;
    private final long backlogBudgetPoints;
    /** Points of snapshots that connections hold and have not finished sending; bounded by the budget. */
    private final AtomicLong backlogPointsHeld = new AtomicLong();
    /** Guards {@link #history} and {@link #subscribers} against each other. */
    private final Object lock = new Object();
    private final ExecutorService sendExecutor;
    private final ScheduledExecutorService scheduler;
    private final Semaphore sendPermits;
    private final Set<Subscriber> subscribers = ConcurrentHashMap.newKeySet();
    private final AtomicInteger subscriberCount = new AtomicInteger();
    private final List<ScheduledFuture<?>> periodicTasks = new CopyOnWriteArrayList<>();
    private final AtomicBoolean running = new AtomicBoolean();

    public VehicleStreamBroadcaster(
            PlatformSettings.Stream settings,
            RecentPositions history,
            long backlogBudgetPoints,
            ExecutorService sendExecutor,
            ScheduledExecutorService scheduler) {
        this.settings = settings;
        this.history = history;
        this.backlogBudgetPoints = backlogBudgetPoints;
        this.sendExecutor = sendExecutor;
        this.scheduler = scheduler;
        this.sendPermits = new Semaphore(settings.sendPoolSize());
    }

    /** Registers a new subscriber, or throws when the cap is reached. */
    public SseEmitter subscribe() {
        if (subscriberCount.incrementAndGet() > settings.maxEmitters()) {
            subscriberCount.decrementAndGet();
            throw new CapacityExceededException(settings.maxEmitters());
        }
        Subscriber subscriber;
        synchronized (lock) {
            List<RecentPositions.VehicleTrail> snapshot = history.snapshot();
            long points = snapshot.stream().mapToLong(trail -> trail.points().size()).sum();
            if (backlogPointsHeld.get() + points > backlogBudgetPoints) {
                // Every connection holds its own copy of the snapshot until its backlog is sent, so the
                // memory of a burst of connections is bounded here and not only by max-emitters.
                subscriberCount.decrementAndGet();
                throw new CapacityExceededException("the backlogs being sent already hold " + backlogPointsHeld.get() + " points");
            }
            backlogPointsHeld.addAndGet(points);
            subscriber = new Subscriber(snapshot, points);
            subscribers.add(subscriber);
        }
        // Sending something at once commits the response headers, so the browser's EventSource opens
        // now and not when the first position arrives.
        subscriber.enqueue(HEARTBEAT);
        return subscriber.emitter;
    }

    /** Sends a live report to every subscriber and keeps it for the backlog of the next one. */
    public void publish(PositionReport report) {
        StreamItem item = new StreamItem.PositionItem(VehiclePositionEvent.from(report));
        synchronized (lock) {
            history.add(report);
            for (Subscriber subscriber : subscribers) {
                subscriber.enqueue(item);
            }
        }
    }

    /** Keeps a replayed history report for the backlog; it is not a live event, so no subscriber gets it. */
    public void remember(PositionReport report) {
        synchronized (lock) {
            history.add(report);
        }
    }

    public int subscriberCount() {
        return subscriberCount.get();
    }

    @Override
    public void start() {
        if (!running.compareAndSet(false, true)) {
            return;
        }
        long heartbeatMillis = settings.heartbeatInterval().toMillis();
        periodicTasks.add(
                scheduler.scheduleWithFixedDelay(
                        this::enqueueHeartbeats, heartbeatMillis, heartbeatMillis, TimeUnit.MILLISECONDS));
        long sweepMillis = Math.max(settings.sendTimeout().toMillis() / 4, 10);
        periodicTasks.add(
                scheduler.scheduleWithFixedDelay(
                        this::abandonStalledSends, sweepMillis, sweepMillis, TimeUnit.MILLISECONDS));
    }

    /** Ends every stream first, so that graceful shutdown does not wait for connections that never end. */
    @Override
    public void stop() {
        if (!running.compareAndSet(true, false)) {
            return;
        }
        for (ScheduledFuture<?> task : periodicTasks) {
            task.cancel(false);
        }
        periodicTasks.clear();
        for (Subscriber subscriber : subscribers) {
            subscriber.finish();
        }
        sendExecutor.shutdown();
        scheduler.shutdown();
    }

    @Override
    public boolean isRunning() {
        return running.get();
    }

    /** Stops before the web server's graceful shutdown (Integer.MAX_VALUE - 1024) and after the consumer. */
    @Override
    public int getPhase() {
        return Integer.MAX_VALUE - 1;
    }

    private void enqueueHeartbeats() {
        for (Subscriber subscriber : subscribers) {
            subscriber.enqueue(HEARTBEAT);
        }
    }

    private void abandonStalledSends() {
        long now = System.nanoTime();
        for (Subscriber subscriber : subscribers) {
            subscriber.abandonIfStalled(now);
        }
    }

    /** One permit of the send pool, given back once by whoever gets there first: the send or the watchdog. */
    private final class SendInFlight {

        final long startedNanos = System.nanoTime();
        private final AtomicBoolean permitReleased = new AtomicBoolean();

        void releasePermit() {
            if (permitReleased.compareAndSet(false, true)) {
                sendPermits.release();
            }
        }
    }

    private final class Subscriber {

        /**
         * Spring buffers, without bound, whatever is sent before it has attached the response to the
         * emitter. So nothing is sent until the container is about to attach it: this hook of the
         * emitter runs just before. Until then the bounded queue holds the items.
         */
        private final class OpeningEmitter extends SseEmitter {

            OpeningEmitter(long timeoutMillis) {
                super(timeoutMillis);
            }

            @Override
            protected void extendResponse(ServerHttpResponse response) {
                super.extendResponse(response);
                opened = true;
                if (!isEmpty()) {
                    startDrainIfIdle();
                }
            }
        }

        final SseEmitter emitter = new OpeningEmitter(settings.emitterTimeout().toMillis());

        private final long createdNanos = System.nanoTime();
        private final ArrayDeque<StreamItem> queue = new ArrayDeque<>();
        /** Sent before the queue's items and kept out of it, so overflow cannot drop it; guarded by {@code queue}. */
        private StreamItem.@Nullable BacklogItem pendingBacklog;
        /** This subscriber's share of {@link #backlogPointsHeld}, given back once its backlog is sent or it ends. */
        private final AtomicLong heldBacklogPoints = new AtomicLong();
        private final AtomicBoolean draining = new AtomicBoolean();
        private final AtomicBoolean released = new AtomicBoolean();
        private final AtomicBoolean abandoned = new AtomicBoolean();
        private volatile boolean opened;
        private volatile @Nullable SendInFlight inFlight;

        Subscriber(List<RecentPositions.VehicleTrail> snapshot, long snapshotPoints) {
            pendingBacklog = new StreamItem.BacklogItem(snapshot);
            heldBacklogPoints.set(snapshotPoints);
            emitter.onCompletion(this::release);
            emitter.onError(failure -> release());
            emitter.onTimeout(
                    () -> {
                        release();
                        emitter.complete();
                    });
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
            SendInFlight flight = inFlight;
            if (flight == null
                    || now - flight.startedNanos < settings.sendTimeout().toNanos()
                    || !abandoned.compareAndSet(false, true)) {
                return;
            }
            flight.releasePermit();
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
                StreamItem.BacklogItem backlog = pendingBacklog;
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
            SendInFlight flight = new SendInFlight();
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
                flight.releasePermit();
                if (item instanceof StreamItem.BacklogItem) {
                    freeBacklogPoints();
                }
            }
        }

        private SseEmitter.SseEventBuilder toFrame(StreamItem item) {
            return switch (item) {
                case StreamItem.PositionItem position ->
                        SseEmitter.event()
                                .name(StreamEventName.VEHICLE_POSITION.wireName())
                                .data(position.event(), MediaType.APPLICATION_JSON);
                case StreamItem.BacklogItem backlog ->
                        SseEmitter.event()
                                .name(StreamEventName.VEHICLE_BACKLOG.wireName())
                                .data(VehicleBacklogEvent.from(backlog.snapshot()), MediaType.APPLICATION_JSON);
                case StreamItem.HeartbeatItem heartbeat -> SseEmitter.event().comment("heartbeat");
            };
        }
    }
}
