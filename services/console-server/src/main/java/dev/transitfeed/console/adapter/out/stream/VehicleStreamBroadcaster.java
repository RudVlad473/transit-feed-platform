package dev.transitfeed.console.adapter.out.stream;

import dev.transitfeed.console.adapter.out.stream.exceptions.CapacityExceededException;
import dev.transitfeed.console.adapter.out.stream.records.BacklogStreamItemRecord;
import dev.transitfeed.console.adapter.out.stream.records.HaltStreamItemRecord;
import dev.transitfeed.console.adapter.out.stream.records.HeartbeatStreamItemRecord;
import dev.transitfeed.console.adapter.out.stream.records.PositionStreamItemRecord;
import dev.transitfeed.console.adapter.out.stream.records.StreamItem;
import dev.transitfeed.console.adapter.out.stream.records.VehicleHaltEventRecord;
import dev.transitfeed.console.adapter.out.stream.records.VehiclePositionEventRecord;
import dev.transitfeed.console.application.HaltedVehiclesBuffer;
import dev.transitfeed.console.application.RecentPositionsBuffer;
import dev.transitfeed.console.application.port.out.PublishHaltPort;
import dev.transitfeed.console.application.port.out.PublishPositionPort;
import dev.transitfeed.console.application.port.out.RememberHaltPort;
import dev.transitfeed.console.application.port.out.RememberPositionPort;
import dev.transitfeed.console.application.records.VehicleTrailRecord;
import dev.transitfeed.console.config.records.StreamSettingsRecord;
import dev.transitfeed.console.domain.records.PositionReportRecord;
import dev.transitfeed.console.domain.records.StopEventRecord;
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
 * queue. {@code publish}, {@code remember} and {@link #subscribe} take one lock, so no report is
 * lost or sent ahead of the snapshot. Sends are bounded and timed per ADR 0009, "Fan-out".
 */
public class VehicleStreamBroadcaster
        implements SmartLifecycle, PublishPositionPort, RememberPositionPort, PublishHaltPort, RememberHaltPort {

    private static final HeartbeatStreamItemRecord HEARTBEAT = new HeartbeatStreamItemRecord();

    private final StreamSettingsRecord settings;
    private final RecentPositionsBuffer history;
    private final HaltedVehiclesBuffer halts;
    private final long backlogBudgetPoints;
    /** Points of snapshots that connections hold and have not finished sending; bounded by the budget. */
    private final AtomicLong backlogPointsHeld = new AtomicLong();
    /** Guards {@link #history}, {@link #halts} and {@link #subscribers} against each other. */
    private final Object lock = new Object();
    private final ExecutorService sendExecutor;
    private final ScheduledExecutorService scheduler;
    private final Semaphore sendPermits;
    private final Set<StreamSubscriber> subscribers = ConcurrentHashMap.newKeySet();
    private final AtomicInteger subscriberCount = new AtomicInteger();
    private final List<ScheduledFuture<?>> periodicTasks = new CopyOnWriteArrayList<>();
    private final AtomicBoolean running = new AtomicBoolean();

    public VehicleStreamBroadcaster(
            StreamSettingsRecord settings,
            RecentPositionsBuffer history,
            HaltedVehiclesBuffer halts,
            long backlogBudgetPoints,
            ExecutorService sendExecutor,
            ScheduledExecutorService scheduler) {
        this.settings = settings;
        this.history = history;
        this.halts = halts;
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
        StreamSubscriber subscriber;
        synchronized (lock) {
            List<VehicleTrailRecord> snapshot = history.snapshot();
            long points = snapshot.stream().mapToLong(trail -> trail.points().size()).sum();
            if (backlogPointsHeld.get() + points > backlogBudgetPoints) {
                // Every connection holds its own copy of the snapshot until its backlog is sent, so the
                // memory of a burst of connections is bounded here and not only by max-emitters.
                subscriberCount.decrementAndGet();
                throw new CapacityExceededException("the backlogs being sent already hold " + backlogPointsHeld.get() + " points");
            }
            backlogPointsHeld.addAndGet(points);
            subscriber =
                    new StreamSubscriber(
                            settings,
                            new BacklogStreamItemRecord(snapshot, halts.snapshot()),
                            points,
                            subscribers,
                            subscriberCount,
                            backlogPointsHeld,
                            sendExecutor,
                            sendPermits);
            subscribers.add(subscriber);
        }
        // Sending something at once commits the response headers, so the browser's EventSource opens
        // now and not when the first position arrives.
        subscriber.enqueue(HEARTBEAT);
        return subscriber.emitter;
    }

    /** Sends a live report to every subscriber and keeps it for the backlog of the next one. */
    @Override
    public void publish(PositionReportRecord report) {
        StreamItem item = new PositionStreamItemRecord(VehiclePositionEventRecord.from(report));
        synchronized (lock) {
            history.add(report);
            halts.notePosition(report.vehicleId(), report.eventTime());
            for (StreamSubscriber subscriber : subscribers) {
                subscriber.enqueue(item);
            }
        }
    }

    /** Keeps a replayed history report for the backlog; it is not a live event, so no subscriber gets it. */
    @Override
    public void remember(PositionReportRecord report) {
        synchronized (lock) {
            history.add(report);
            halts.notePosition(report.vehicleId(), report.eventTime());
        }
    }

    /** Sends every subscriber the halt change a live stop event makes, when it makes one. */
    @Override
    public void publish(StopEventRecord event) {
        synchronized (lock) {
            halts.apply(event).ifPresent(change -> {
                StreamItem item = new HaltStreamItemRecord(VehicleHaltEventRecord.from(change));
                for (StreamSubscriber subscriber : subscribers) {
                    subscriber.enqueue(item);
                }
            });
        }
    }

    /** Keeps what a replayed history stop event says; it is not a live event, so no subscriber gets it. */
    @Override
    public void remember(StopEventRecord event) {
        synchronized (lock) {
            halts.apply(event);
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
