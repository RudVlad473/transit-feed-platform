package dev.transitfeed.console.adapter.inbound.kafka;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.adapter.outbound.metrics.StageAgeMetrics;
import dev.transitfeed.console.adapter.outbound.stream.VehicleStreamBroadcaster;
import dev.transitfeed.console.application.HaltedVehiclesBuffer;
import dev.transitfeed.console.application.RecentPositionsBuffer;
import dev.transitfeed.console.application.StreamBacklogBuffer;
import dev.transitfeed.console.application.service.HandlePositionReportService;
import dev.transitfeed.console.application.service.HandleStopEventService;
import dev.transitfeed.console.application.service.ObserveStageAgeService;
import dev.transitfeed.console.config.records.BacklogSettingsRecord;
import dev.transitfeed.console.config.records.StreamSettingsRecord;
import dev.transitfeed.eventlog.ReplayingConsumer;
import dev.transitfeed.eventlog.records.ConsumerTimingSettingsRecord;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.regex.Pattern;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

/** The library's consume loop over the service's handler, the real buffers and the broadcaster, with no broker. */
// A name under .invalid never resolves (RFC 2606), so building the Kafka client fails each time.
@ExtendWith(OutputCaptureExtension.class)
class ReportIntakeTest {

    private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor();
    private final ReplayingConsumer unresolved = intake("kafka.invalid:9092");

    @AfterEach
    void stopTheConsumerAndTheSchedulerOfTheBroadcaster() {
        unresolved.stop();
        scheduler.shutdownNow();
    }

    @Test
    void start_brokerNameDoesNotResolve_keepsRunningAndTriesAgain(CapturedOutput output)
            throws InterruptedException {
        unresolved.start();

        waitForTwoFailures(output);
        assertThat(occurrences(output.toString(), "consumer failed")).isGreaterThanOrEqualTo(2);
        assertThat(unresolved.isRunning()).isTrue();
    }

    @Test
    void stop_consumerThatKeepsFailingToConnect_isNoLongerRunning(CapturedOutput output) throws InterruptedException {
        unresolved.start();
        waitForTwoFailures(output);

        unresolved.stop();

        assertThat(unresolved.isRunning()).isFalse();
    }

    private static void waitForTwoFailures(CapturedOutput output) throws InterruptedException {
        long deadline = System.nanoTime() + Duration.ofSeconds(20).toNanos();
        while (System.nanoTime() < deadline && occurrences(output.toString(), "consumer failed") < 2) {
            Thread.sleep(50);
        }
    }

    private static int occurrences(String text, String part) {
        return text.split(Pattern.quote(part), -1).length - 1;
    }

    private ReplayingConsumer intake(String bootstrapServers) {
        BacklogSettingsRecord backlog = new BacklogSettingsRecord(
                Duration.ofMinutes(3),
                Duration.ofMinutes(3),
                300,
                Duration.ofSeconds(3),
                1_000_000L,
                Duration.ofSeconds(30));
        StreamBacklogBuffer streamBacklog =
                new StreamBacklogBuffer(
                        new RecentPositionsBuffer(
                                backlog.retention(),
                                backlog.window(),
                                backlog.maxPointsPerVehicle(),
                                backlog.minPointSpacing(),
                                backlog.vehicleAgeLimit()),
                        new HaltedVehiclesBuffer(backlog.retention(), backlog.window()));
        VehicleStreamBroadcaster broadcaster =
                new VehicleStreamBroadcaster(
                        new StreamSettingsRecord(
                                500, 256, Duration.ofSeconds(15), 8, Duration.ofSeconds(10), Duration.ofMinutes(30), Duration.ofSeconds(5)),
                        streamBacklog,
                        backlog.maxHeldPoints(),
                        Executors.newVirtualThreadPerTaskExecutor(),
                        scheduler);
        VehicleReportHandler handler =
                new VehicleReportHandler(
                        new HandlePositionReportService(streamBacklog, broadcaster),
                        new HandleStopEventService(streamBacklog, broadcaster, Duration.ofSeconds(5)),
                        new ObserveStageAgeService(new StageAgeMetrics(new SimpleMeterRegistry())),
                        streamBacklog);
        return new ReplayingConsumer(
                bootstrapServers,
                "http://localhost:8081",
                List.of("hfp.vehicle-position.clean.v1", "hfp.stop-event.v1"),
                backlog.retention(),
                false,
                new ConsumerTimingSettingsRecord(
                        Duration.ofMillis(500), Duration.ofSeconds(5), Duration.ofMillis(500), Duration.ofSeconds(10), Duration.ofSeconds(10)),
                handler);
    }
}
