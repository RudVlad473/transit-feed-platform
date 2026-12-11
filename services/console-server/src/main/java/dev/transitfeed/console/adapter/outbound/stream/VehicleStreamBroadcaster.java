package dev.transitfeed.console.adapter.outbound.stream;

import dev.transitfeed.console.adapter.outbound.stream.exceptions.CapacityExceededException;
import dev.transitfeed.console.adapter.outbound.stream.records.BacklogStreamItemRecord;
import dev.transitfeed.console.adapter.outbound.stream.records.HaltStreamItemRecord;
import dev.transitfeed.console.adapter.outbound.stream.records.HeartbeatStreamItemRecord;
import dev.transitfeed.console.adapter.outbound.stream.records.PositionStreamItemRecord;
import dev.transitfeed.console.adapter.outbound.stream.records.StreamItem;
import dev.transitfeed.console.adapter.outbound.stream.records.VehicleHaltEventRecord;
import dev.transitfeed.console.adapter.outbound.stream.records.VehiclePositionEventRecord;
import dev.transitfeed.console.application.StreamBacklogBuffer;
import dev.transitfeed.console.application.port.outbound.PublishHaltPort;
import dev.transitfeed.console.application.port.outbound.PublishPositionPort;
import dev.transitfeed.console.application.records.HaltChangeRecord;
import dev.transitfeed.console.application.records.VehicleTrailRecord;
import dev.transitfeed.console.config.records.StreamSettingsRecord;
import dev.transitfeed.console.domain.records.PositionReportRecord;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.context.SmartLifecycle;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** Fans position and halt events out to browsers over server-sent events with the disciplines of ADR 0009.
 *
 * <p>Every connection opens with one backlog snapshot, held outside the subscriber's drop-oldest
 * queue. The lock that keeps a report, fans it out and takes a snapshot is the {@link StreamBacklogBuffer}'s,
 * so no report is lost or sent ahead of the snapshot. Sends are bounded and timed per ADR 0009, "Fan-out".
 */
public class VehicleStreamBroadcaster implements SmartLifecycle, PublishPositionPort, PublishHaltPort {

    private static final HeartbeatStreamItemRecord HEARTBEAT = new HeartbeatStreamItemRecord();

    /** A stalled send is looked for this many times within the send timeout, and never more often than every 10 ms. */
    private static final int STALLED_SEND_SWEEPS_PER_TIMEOUT = 4;

    private static final long SHORTEST_STALLED_SEND_SWEEP_MILLIS = 10;

    private final StreamSettingsRecord settings;
    private final StreamBacklogBuffer backlog;
    private final long backlogBudgetPoints;
    /** Points of snapshots that connections hold and have not finished sending; bounded by the budget. */
    private final AtomicLong backlogPointsHeld = new AtomicLong();
    private final ExecutorService sendExecutor;
    private final ScheduledExecutorService scheduler;
    private final Semaphore sendPermits;
    private final Set<StreamSubscriber> subscribers = ConcurrentHashMap.newKeySet();
    private final AtomicInteger subscriberCount = new AtomicInteger();
    private final List<ScheduledFuture<?>> periodicTasks = new CopyOnWriteArrayList<>();
    private final AtomicBoolean running = new AtomicBoolean();

    public VehicleStreamBroadcaster(
            StreamSettingsRecord settings,
            StreamBacklogBuffer backlog,
            long backlogBudgetPoints,
            ExecutorService sendExecutor,
            ScheduledExecutorService scheduler) {
        this.settings = settings;
        this.backlog = backlog;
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
        StreamSubscriber subscriber = backlog.attach(this::register);
        // Sending something at once commits the response headers, so the browser's EventSource opens
        // now and not when the first position arrives.
        subscriber.enqueue(HEARTBEAT);
        return subscriber.emitter;
    }

    /** Sends a live report to every subscriber; the caller has kept it and holds the backlog's lock. */
    @Override
    public void publish(PositionReportRecord report) {
        fanOut(new PositionStreamItemRecord(VehiclePositionEventRecord.from(report)));
    }

    /** Sends a live halt change to every subscriber; the caller has applied it and holds the backlog's lock. */
    @Override
    public void publish(HaltChangeRecord change) {
        fanOut(new HaltStreamItemRecord(VehicleHaltEventRecord.from(change)));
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
        long sweepMillis = Math.max(
                settings.sendTimeout().toMillis() / STALLED_SEND_SWEEPS_PER_TIMEOUT, SHORTEST_STALLED_SEND_SWEEP_MILLIS);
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
        for (StreamSubscriber subscriber : subscribers) {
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

    /** Runs with the backlog's lock held, so that no report falls between the snapshot and the registration. */
    private StreamSubscriber register(List<VehicleTrailRecord> snapshot, List<HaltChangeRecord> halts) {
        long points = snapshot.stream().mapToLong(trail -> trail.points().size()).sum();
        if (backlogPointsHeld.get() + points > backlogBudgetPoints) {
            // Every connection holds its own copy of the snapshot until its backlog is sent, so the
            // memory of a burst of connections is bounded here and not only by max-emitters.
            subscriberCount.decrementAndGet();
            throw new CapacityExceededException("the backlogs being sent already hold " + backlogPointsHeld.get() + " points");
        }
        backlogPointsHeld.addAndGet(points);
        StreamSubscriber subscriber =
                new StreamSubscriber(
                        settings,
                        new BacklogStreamItemRecord(snapshot, halts),
                        points,
                        subscribers,
                        subscriberCount,
                        backlogPointsHeld,
                        sendExecutor,
                        sendPermits);
        subscribers.add(subscriber);
        return subscriber;
    }

    private void fanOut(StreamItem item) {
        for (StreamSubscriber subscriber : subscribers) {
            subscriber.enqueue(item);
        }
    }

    private void enqueueHeartbeats() {
        for (StreamSubscriber subscriber : subscribers) {
            subscriber.enqueue(HEARTBEAT);
        }
    }

    private void abandonStalledSends() {
        long now = System.nanoTime();
        for (StreamSubscriber subscriber : subscribers) {
            subscriber.abandonIfStalled(now);
        }
    }
}
