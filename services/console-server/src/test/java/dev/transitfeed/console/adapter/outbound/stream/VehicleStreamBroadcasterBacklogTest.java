package dev.transitfeed.console.adapter.outbound.stream;

import static dev.transitfeed.console.testsupport.SseTestClient.WAIT;
import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.transitfeed.console.application.port.inbound.HandlePositionReportPort;
import dev.transitfeed.console.application.port.inbound.HandleStopEventPort;
import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.console.domain.enums.StopEventTypeEnum;
import dev.transitfeed.console.domain.records.PositionReportRecord;
import dev.transitfeed.console.domain.records.StopEventRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import dev.transitfeed.console.testsupport.PushContractValidator;
import dev.transitfeed.console.testsupport.SamplePositionFactory;
import dev.transitfeed.console.testsupport.SseTestClient;
import dev.transitfeed.console.testsupport.records.SseFrameRecord;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.locks.LockSupport;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.NestedTestConfiguration;
import org.springframework.test.context.NestedTestConfiguration.EnclosingConfiguration;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
            // Large enough that the race case never drops a live item of a client that reads a few dozen.
            "platform.stream.queue-capacity=20000",
            // Every published report is kept, whatever the default spacing; RecentPositionsBufferTest holds the thinning.
            "platform.backlog.min-point-spacing=0s",
        })
class VehicleStreamBroadcasterBacklogTest {

    private static final ObjectMapper JSON = new ObjectMapper();
    private static final Instant TEN = Instant.parse("2026-11-25T10:00:00Z");
    private static final long PUBLISH_PAUSE_NANOS = 20_000;
    private static final int CONNECTIONS = 60;
    private static final int LIVE_EVENTS_READ = 30;

    @LocalServerPort private int port;

    @Autowired private HandlePositionReportPort positions;

    @Autowired private HandleStopEventPort stops;

    private static boolean isPosition(SseFrameRecord frame) {
        return frame.event().equals("vehicle-position");
    }

    private static JsonNode vehicleOf(JsonNode backlog, String vehicleNumber) {
        for (JsonNode vehicle : backlog.get("vehicles")) {
            if (vehicle.get("vehicle_number").asText().equals(vehicleNumber)) {
                return vehicle;
            }
        }
        throw new AssertionError("no vehicle " + vehicleNumber + " in the backlog");
    }

    @Test
    void connect_afterReportsWerePublished_firstEventIsTheBacklogWithTheirPoints() throws Exception {
        positions.handle(SamplePositionFactory.report("BL001", TEN, 60.1, 24.9), OriginEnum.LIVE);
        positions.handle(SamplePositionFactory.report("BL001", TEN.plusSeconds(1), 60.2, 25.0), OriginEnum.LIVE);

        try (SseTestClient client = SseTestClient.open(port)) {
            SseFrameRecord first = client.nextFrame(WAIT);

            assertThat(first.event()).isEqualTo("vehicle-backlog");
            assertThat(PushContractValidator.backlogViolations(first.data())).isEmpty();
            JsonNode vehicle = vehicleOf(JSON.readTree(first.data()), "BL001");
            assertThat(vehicle.get("operator_id").asText()).isEqualTo("0055");
            assertThat(vehicle.get("mode").asText()).isEqualTo("bus");
            assertThat(vehicle.get("points").toString()).isEqualTo("[[1795600800000,60.1,24.9],[1795600801000,60.2,25.0]]");
        }
    }

    /** The retention is the default 270 s and the window 180 s; 200 s is between the two. */
    @Test
    @DirtiesContext
    void connect_positionsOlderThanTheWindowButInsideTheRetention_backlogHoldsOnlyTheWindowsPoints()
            throws Exception {
        positions.handle(SamplePositionFactory.report("RT001", TEN, 60.1, 24.9), OriginEnum.LIVE);
        positions.handle(SamplePositionFactory.report("RT002", TEN, 60.2, 25.0), OriginEnum.LIVE);
        positions.handle(SamplePositionFactory.report("RT001", TEN.plusSeconds(200), 60.3, 25.1), OriginEnum.LIVE);

        try (SseTestClient client = SseTestClient.open(port)) {
            JsonNode backlog = JSON.readTree(client.nextFrame(WAIT).data());

            assertThat(backlog.get("vehicles").findValuesAsText("vehicle_number")).containsExactly("RT001");
            assertThat(vehicleOf(backlog, "RT001").get("points").toString())
                    .isEqualTo("[[1795601000000,60.3,25.1]]");
        }
    }

    /**
     * The other Vehicle's report brings a sweep of the halts if they are swept once per window, and none
     * while they are swept once per retention.
     */
    @Test
    @DirtiesContext
    void connect_haltSilentForMoreThanTheWindowButLessThanTheRetention_backlogStillListsIt() throws Exception {
        Instant six = Instant.parse("2026-12-07T18:00:00Z");
        stops.handle(
                new StopEventRecord(
                        new VehicleIdRecord("0055", "RT003"), StopEventTypeEnum.ARRIVAL, "tram", six, six, 60.17, 24.94),
                OriginEnum.LIVE);
        positions.handle(SamplePositionFactory.report("RT004", six.plusSeconds(200), 60.1, 24.9), OriginEnum.LIVE);

        try (SseTestClient client = SseTestClient.open(port)) {
            JsonNode backlog = JSON.readTree(client.nextFrame(WAIT).data());

            assertThat(backlog.get("halts").findValuesAsText("vehicle_number")).containsExactly("RT003");
        }
    }

    /** The retention is the default 270 s and the window 180 s; the Departure ends up 190 s back. */
    @Test
    @DirtiesContext
    void connect_haltEndedMoreThanAWindowAgoButWithinTheRetention_backlogLeavesItOut() throws Exception {
        Instant six = Instant.parse("2026-12-07T18:00:00Z");
        VehicleIdRecord vehicle = new VehicleIdRecord("0055", "RT005");
        stops.handle(
                new StopEventRecord(vehicle, StopEventTypeEnum.ARRIVAL, "tram", six, six, 60.17, 24.94),
                OriginEnum.LIVE);
        stops.handle(
                new StopEventRecord(
                        vehicle,
                        StopEventTypeEnum.DEPARTURE,
                        "tram",
                        six.plusSeconds(10),
                        six.plusSeconds(10),
                        60.17,
                        24.94),
                OriginEnum.LIVE);
        positions.handle(SamplePositionFactory.report("RT006", six.plusSeconds(200), 60.1, 24.9), OriginEnum.LIVE);

        try (SseTestClient client = SseTestClient.open(port)) {
            JsonNode backlog = JSON.readTree(client.nextFrame(WAIT).data());

            assertThat(backlog.get("ended_halts")).isEqualTo(JSON.readTree("[]"));
        }
    }

    @Test
    void remember_reportOfHistory_appearsInTheBacklogOfTheNextConnection() throws Exception {
        positions.handle(SamplePositionFactory.report("RM003", TEN, 60.3, 25.3), OriginEnum.HISTORY);

        try (SseTestClient client = SseTestClient.open(port)) {
            SseFrameRecord first = client.nextFrame(WAIT);

            assertThat(first.event()).isEqualTo("vehicle-backlog");
            assertThat(vehicleOf(JSON.readTree(first.data()), "RM003").get("points").toString())
                    .isEqualTo("[[1795600800000,60.3,25.3]]");
        }
    }

    @Test
    void remember_reportOfHistory_isNotSentLiveToAConnectedClientButAFollowingPublishIs() throws Exception {
        try (SseTestClient client = SseTestClient.open(port)) {
            client.nextFrame(WAIT);

            positions.handle(SamplePositionFactory.report("RM001", TEN, 60.1, 24.9), OriginEnum.HISTORY);
            positions.handle(SamplePositionFactory.report("RM002", TEN, 60.2, 25.0), OriginEnum.LIVE);
            SseFrameRecord live = client.awaitFrame(VehicleStreamBroadcasterBacklogTest::isPosition, WAIT);

            assertThat(JSON.readTree(live.data()).get("vehicle_number").asText()).isEqualTo("RM002");
        }
    }

    /**
     * Drops its context afterwards: its reports are a day later than the other cases', and the backlog
     * holds only the last window before the newest report.
     */
    @Test
    @DirtiesContext
    void connect_whileReportsArePublishedContinuously_backlogAndLiveEventsMeetWithoutGapOrRepeat() throws Exception {
        List<String> vehicles = List.of("RC1", "RC2", "RC3");
        Instant base = Instant.parse("2026-11-26T00:00:00Z");
        AtomicLong steps = new AtomicLong();
        Thread publisher =
                Thread.ofPlatform()
                        .name("race-publisher")
                        .unstarted(
                                () -> {
                                    while (!Thread.currentThread().isInterrupted()) {
                                        long step = steps.get();
                                        for (String vehicle : vehicles) {
                                            positions.handle(
                                                    SamplePositionFactory.report(vehicle, base.plusSeconds(step), 60.0, 24.0),
                                                    OriginEnum.LIVE);
                                        }
                                        steps.incrementAndGet();
                                        LockSupport.parkNanos(PUBLISH_PAUSE_NANOS);
                                    }
                                });
        publisher.start();
        try {
            await().atMost(WAIT).until(() -> steps.get() >= 1);

            for (int connection = 0; connection < CONNECTIONS; connection++) {
                try (SseTestClient client = SseTestClient.open(port)) {
                    SseFrameRecord first = client.nextFrame(WAIT);
                    assertThat(first.event()).as("connection %d", connection).isEqualTo("vehicle-backlog");
                    JsonNode backlog = JSON.readTree(first.data());
                    Map<String, Long> expectedNext = new HashMap<>();
                    for (String vehicle : vehicles) {
                        JsonNode points = vehicleOf(backlog, vehicle).get("points");
                        expectedNext.put(vehicle, points.get(points.size() - 1).get(0).asLong() + 1000);
                    }

                    for (int live = 0; live < LIVE_EVENTS_READ; live++) {
                        JsonNode event = JSON.readTree(client.awaitFrame(VehicleStreamBroadcasterBacklogTest::isPosition, WAIT).data());
                        String vehicle = event.get("vehicle_number").asText();
                        long eventMillis = Instant.parse(event.get("event_time").asText()).toEpochMilli();
                        assertThat(eventMillis)
                                .as("connection %d, live event %d of %s", connection, live, vehicle)
                                .isEqualTo(expectedNext.get(vehicle));
                        expectedNext.put(vehicle, eventMillis + 1000);
                    }
                }
            }
        } finally {
            publisher.interrupt();
            publisher.join(Duration.ofSeconds(5));
        }
    }

    @Nested
    @NestedTestConfiguration(EnclosingConfiguration.OVERRIDE)
    @SpringBootTest(
            webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
            properties = {"platform.backlog.max-held-points=2", "platform.backlog.min-point-spacing=0s"})
    class WithABudgetSmallerThanTheBacklog {

        @LocalServerPort private int budgetPort;

        @Autowired private HandlePositionReportPort budgetPositions;

        @Test
        void connect_backlogOfThreePointsAgainstABudgetOfTwo_gets503() throws Exception {
            budgetPositions.handle(SamplePositionFactory.report("BG001", TEN, 60.1, 24.9), OriginEnum.LIVE);
            budgetPositions.handle(SamplePositionFactory.report("BG001", TEN.plusSeconds(1), 60.2, 25.0), OriginEnum.LIVE);
            budgetPositions.handle(SamplePositionFactory.report("BG001", TEN.plusSeconds(2), 60.3, 25.1), OriginEnum.LIVE);

            try (SseTestClient client = SseTestClient.open(budgetPort)) {
                assertThat(client.status()).isEqualTo(503);
            }
        }
    }

    @Nested
    @NestedTestConfiguration(EnclosingConfiguration.OVERRIDE)
    @SpringBootTest(
            webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
            properties = {"platform.backlog.max-held-points=4", "platform.backlog.min-point-spacing=0s"})
    class WithABudgetOfOneBacklogAndAHalf {

        @LocalServerPort private int budgetPort;

        @Autowired private HandlePositionReportPort budgetPositions;

        @Test
        void connect_afterAnEarlierConnectionsBacklogWasSent_isAdmittedAgain() throws Exception {
            budgetPositions.handle(SamplePositionFactory.report("BG002", TEN, 60.1, 24.9), OriginEnum.LIVE);
            budgetPositions.handle(SamplePositionFactory.report("BG002", TEN.plusSeconds(1), 60.2, 25.0), OriginEnum.LIVE);
            budgetPositions.handle(SamplePositionFactory.report("BG002", TEN.plusSeconds(2), 60.3, 25.1), OriginEnum.LIVE);

            try (SseTestClient first = SseTestClient.open(budgetPort)) {
                SseFrameRecord backlog = first.nextFrame(WAIT);

                assertThat(backlog.event()).isEqualTo("vehicle-backlog");
                // The first connection stays open: what frees its points is the end of the send, not the disconnect.
                await().atMost(WAIT)
                        .until(
                                () -> {
                                    try (SseTestClient second = SseTestClient.open(budgetPort)) {
                                        return second.status() == 200;
                                    }
                                });
            }
        }
    }

    @Nested
    @NestedTestConfiguration(EnclosingConfiguration.OVERRIDE)
    @SpringBootTest(
            webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
            properties = {"platform.backlog.max-held-points=3", "platform.backlog.min-point-spacing=0s"})
    class WithABudgetEqualToTheBacklog {

        @LocalServerPort private int budgetPort;

        @Autowired private HandlePositionReportPort budgetPositions;

        @Test
        void connect_backlogOfThreePointsAgainstABudgetOfThree_isAdmitted() throws Exception {
            budgetPositions.handle(SamplePositionFactory.report("BG003", TEN, 60.1, 24.9), OriginEnum.LIVE);
            budgetPositions.handle(SamplePositionFactory.report("BG003", TEN.plusSeconds(1), 60.2, 25.0), OriginEnum.LIVE);
            budgetPositions.handle(SamplePositionFactory.report("BG003", TEN.plusSeconds(2), 60.3, 25.1), OriginEnum.LIVE);

            try (SseTestClient client = SseTestClient.open(budgetPort)) {
                assertThat(client.status()).isEqualTo(200);
            }
        }
    }

    @Nested
    @NestedTestConfiguration(EnclosingConfiguration.OVERRIDE)
    @SpringBootTest(
            webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
            properties = "platform.stream.max-emitters=100")
    class WithNothingPublished {

        @LocalServerPort private int emptyPort;

        @Test
        void connect_nothingWasPublished_firstEventIsAnEmptyBacklog() throws Exception {
            try (SseTestClient client = SseTestClient.open(emptyPort)) {
                SseFrameRecord first = client.nextFrame(WAIT);

                assertThat(first.event()).isEqualTo("vehicle-backlog");
                assertThat(first.data()).isEqualTo("{\"vehicles\":[],\"halts\":[],\"ended_halts\":[]}");
            }
        }
    }

    @ParameterizedTest
    @CsvSource(
            delimiter = '|',
            value = {
                "{\"vehicles\":[],\"ended_halts\":[]} | 'halts'",
                "{\"vehicles\":[],\"halts\":[]}       | 'ended_halts'",
            })
    void backlogContract_messageWithoutAHaltList_isRefused(String frame, String missing) {
        List<String> violations = PushContractValidator.backlogViolations(frame);

        assertThat(violations).singleElement().asString().contains(missing);
    }

    @Test
    void backlogContract_vehicleWithoutAnIngestTime_isRefused() {
        String withoutIngestTime =
                """
                {"vehicles":[{"operator_id":"0055","vehicle_number":"01216","mode":"bus",
                              "points":[[1796666400000,60.17,24.94]]}],"halts":[],"ended_halts":[]}
                """;

        List<String> violations = PushContractValidator.backlogViolations(withoutIngestTime);

        assertThat(violations).singleElement().asString().contains("ingest_time_ms");
    }

    /** Each case gets its own context, since the halt state's clock only runs forward. */
    @Nested
    @NestedTestConfiguration(EnclosingConfiguration.OVERRIDE)
    @SpringBootTest(
            webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
            // The halt sweep runs once per retention, and these cases' times are set against 180 s.
            properties = "platform.backlog.retention=180s")
    @DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
    class OfHaltsAndIngestTimes {

        private static final Instant SIX = Instant.parse("2026-12-07T18:00:00Z");
        private static final VehicleIdRecord TRAM = new VehicleIdRecord("0055", "01216");
        private static final String THE_HALT_OF_THE_TRAM =
                """
                [{"operator_id":"0055","vehicle_number":"01216","mode":"tram",
                  "event_time":"2026-12-07T18:00:00Z","latitude":60.17,"longitude":24.94}]
                """;

        @LocalServerPort private int haltPort;

        @Autowired private HandleStopEventPort haltStops;

        @Autowired private HandlePositionReportPort haltPositions;

        @Test
        void connect_afterAReport_backlogGivesItsIngestTimeAsAnInteger() throws Exception {
            haltPositions.handle(new PositionReportRecord(
                    TRAM, "tram", null, null, null, null, null, null, 60.17, 24.94, SIX, SIX.plusSeconds(1)),
                    OriginEnum.LIVE);

            String backlog = backlogOf(haltPort);

            assertThat(PushContractValidator.backlogViolations(backlog)).isEmpty();
            JsonNode ingestTime = vehicleOf(JSON.readTree(backlog), "01216").get("ingest_time_ms");
            assertThat(ingestTime.isIntegralNumber()).isTrue();
            assertThat(ingestTime.asLong()).isEqualTo(1796666401000L);
        }

        @Test
        void connect_afterALiveArrival_backlogListsThatHalt() throws Exception {
            haltStops.handle(stopEvent(TRAM, StopEventTypeEnum.ARRIVAL, SIX), OriginEnum.LIVE);

            String backlog = backlogOf(haltPort);

            assertThat(PushContractValidator.backlogViolations(backlog)).isEmpty();
            assertThat(JSON.readTree(backlog).get("halts")).isEqualTo(JSON.readTree(THE_HALT_OF_THE_TRAM));
        }

        @Test
        void connect_afterTheDepartureOfThatHalt_backlogListsItAsEndedAndNoHalt() throws Exception {
            haltStops.handle(stopEvent(TRAM, StopEventTypeEnum.ARRIVAL, SIX), OriginEnum.LIVE);
            haltStops.handle(stopEvent(TRAM, StopEventTypeEnum.DEPARTURE, SIX.plusSeconds(30)), OriginEnum.LIVE);

            String backlog = backlogOf(haltPort);

            assertThat(PushContractValidator.backlogViolations(backlog)).isEmpty();
            assertThat(JSON.readTree(backlog).get("halts")).isEqualTo(JSON.readTree("[]"));
            assertThat(JSON.readTree(backlog).get("ended_halts"))
                    .isEqualTo(JSON.readTree(
                            """
                            [{"operator_id":"0055","vehicle_number":"01216","mode":"tram",
                              "event_time":"2026-12-07T18:00:00Z","end_time":"2026-12-07T18:00:30Z",
                              "latitude":60.17,"longitude":24.94}]
                            """));
        }

        /**
         * The other Vehicle's report sets the sweeps so that one falls more than a retention after the
         * Arrival, and its Departure brings one also when positions reach the halt state no more.
         */
        @Test
        void connect_duringAHaltLongerThanTheRetention_backlogStillListsIt() throws Exception {
            haltPositions.handle(SamplePositionFactory.report("00901", SIX.minusSeconds(150), 60.1, 24.9), OriginEnum.LIVE);
            haltStops.handle(stopEvent(TRAM, StopEventTypeEnum.ARRIVAL, SIX), OriginEnum.LIVE);
            for (int second = 3; second <= 240; second += 3) {
                haltPositions.handle(SamplePositionFactory.report("01216", SIX.plusSeconds(second), 60.17, 24.94), OriginEnum.LIVE);
            }
            haltStops.handle(
                    stopEvent(new VehicleIdRecord("0055", "00901"), StopEventTypeEnum.DEPARTURE, SIX.plusSeconds(210)),
                    OriginEnum.LIVE);

            String backlog = backlogOf(haltPort);

            assertThat(JSON.readTree(backlog).get("halts")).isEqualTo(JSON.readTree(THE_HALT_OF_THE_TRAM));
        }

        @Test
        void connect_afterAnArrivalWithoutCoordinates_backlogLeavesThatHaltOut() throws Exception {
            haltStops.handle(stopEvent(TRAM, StopEventTypeEnum.ARRIVAL, SIX), OriginEnum.LIVE);
            haltStops.handle(new StopEventRecord(
                    new VehicleIdRecord("0055", "00901"), StopEventTypeEnum.ARRIVAL, "tram", SIX, SIX, null, null),
                    OriginEnum.LIVE);

            String backlog = backlogOf(haltPort);

            assertThat(PushContractValidator.backlogViolations(backlog)).isEmpty();
            assertThat(JSON.readTree(backlog).get("halts")).isEqualTo(JSON.readTree(THE_HALT_OF_THE_TRAM));
        }

        private static StopEventRecord stopEvent(VehicleIdRecord vehicle, StopEventTypeEnum type, Instant eventTime) {
            return new StopEventRecord(vehicle, type, "tram", eventTime, eventTime, 60.17, 24.94);
        }

        private static String backlogOf(int port) throws IOException, InterruptedException {
            try (SseTestClient client = SseTestClient.open(port)) {
                return client.nextFrame(WAIT).data();
            }
        }
    }
}
