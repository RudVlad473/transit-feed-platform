package dev.transitfeed.console.application;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.application.records.EndedHaltRecord;
import dev.transitfeed.console.application.records.HaltChangeRecord;
import dev.transitfeed.console.domain.enums.StopEventTypeEnum;
import dev.transitfeed.console.domain.records.StopEventRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;
import org.jetbrains.jetCheck.Generator;
import org.jetbrains.jetCheck.IntDistribution;
import org.jetbrains.jetCheck.PropertyChecker;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class HaltedVehiclesBufferTest {

    private static final Duration RETENTION = Duration.ofMinutes(3);
    private static final Duration WINDOW = Duration.ofMinutes(1);
    private static final VehicleIdRecord TRAM = new VehicleIdRecord("0055", "01216");
    private static final VehicleIdRecord OTHER = new VehicleIdRecord("0055", "00901");
    private static final Instant SIX = Instant.parse("2026-12-07T18:00:00Z");

    private final HaltedVehiclesBuffer buffer = new HaltedVehiclesBuffer(RETENTION, WINDOW);

    @Nested
    class HaltChanges {

        @Test
        void apply_arrivalOnAnEmptyBuffer_returnsAHaltAtItsPosition() {
            Optional<HaltChangeRecord> change = buffer.apply(arrival(SIX, 60.17, 24.94));

            assertThat(change).contains(new HaltChangeRecord(TRAM, "tram", true, SIX, 60.17, 24.94));
            assertThat(buffer.snapshot()).containsExactly(new HaltChangeRecord(TRAM, "tram", true, SIX, 60.17, 24.94));
        }

        @Test
        void apply_departureElsewhereAfterAnArrival_endsTheHaltAndKeepsTheArrivalPosition() {
            buffer.apply(arrival(SIX, 60.17, 24.94));

            Optional<HaltChangeRecord> change = buffer.apply(departure(SIX.plusSeconds(30), 60.20, 24.99));

            assertThat(change).contains(new HaltChangeRecord(TRAM, "tram", false, SIX.plusSeconds(30), 60.17, 24.94));
            assertThat(buffer.snapshot()).isEmpty();
        }

        @Test
        void apply_theSameDepartureAgain_returnsNoChange() {
            buffer.apply(arrival(SIX, 60.17, 24.94));
            buffer.apply(departure(SIX.plusSeconds(30), 60.17, 24.94));

            Optional<HaltChangeRecord> change = buffer.apply(departure(SIX.plusSeconds(30), 60.17, 24.94));

            assertThat(change).isEmpty();
        }

        @Test
        void apply_theSameArrivalAgain_returnsNoChange() {
            buffer.apply(arrival(SIX, 60.17, 24.94));

            Optional<HaltChangeRecord> change = buffer.apply(arrival(SIX, 60.17, 24.94));

            assertThat(change).isEmpty();
        }

        @Test
        void apply_departureOfAVehicleThatWasNotHalted_returnsNoChange() {
            Optional<HaltChangeRecord> change = buffer.apply(departure(SIX, 60.17, 24.94));

            assertThat(change).isEmpty();
        }

        @Test
        void apply_aLaterArrivalWhileHalted_returnsTheNewStartAndPosition() {
            buffer.apply(arrival(SIX, 60.17, 24.94));

            Optional<HaltChangeRecord> change = buffer.apply(arrival(SIX.plusSeconds(60), 60.18, 24.95));

            assertThat(change)
                    .contains(new HaltChangeRecord(TRAM, "tram", true, SIX.plusSeconds(60), 60.18, 24.95));
        }

        @Test
        void apply_anArrivalOlderThanTheHeldDeparture_returnsNoChangeAndStaysNotHalted() {
            buffer.apply(departure(SIX.plusSeconds(30), 60.17, 24.94));

            Optional<HaltChangeRecord> change = buffer.apply(arrival(SIX.plusSeconds(20), 60.17, 24.94));

            assertThat(change).isEmpty();
            assertThat(buffer.snapshot()).isEmpty();
        }

        @Test
        void apply_departureAfterAHaltLongerThanTheRetention_returnsTheEndOfTheHalt() {
            haltAfterAnotherVehicleWasHeard();
            hearTheTramEveryThreeSecondsUntil(240);

            Optional<HaltChangeRecord> change = buffer.apply(departure(SIX.plusSeconds(245), 60.17, 24.94));

            assertThat(change)
                    .contains(new HaltChangeRecord(TRAM, "tram", false, SIX.plusSeconds(245), 60.17, 24.94));
        }
    }

    @Nested
    class RunningHalts {

        @Test
        void notePosition_ofAVehicleWithNoStopEvent_createsNoHalt() {
            buffer.notePosition(TRAM, SIX);

            assertThat(buffer.snapshot()).isEmpty();
        }

        /** The Event times are distinct and within one retention, so nothing ties and nothing is swept. */
        @Test
        void apply_anyOrderOfOneVehiclesStopEvents_haltsExactlyWhenTheNewestIsAnArrival() {
            Generator<StopEventRecord> event = Generator.from(data -> {
                Instant eventTime = SIX.plusSeconds(data.generate(Generator.integers(0, 170)));
                return new StopEventRecord(
                        TRAM,
                        data.generate(Generator.sampledFrom(StopEventTypeEnum.ARRIVAL, StopEventTypeEnum.DEPARTURE)),
                        "tram",
                        eventTime,
                        eventTime,
                        60.17,
                        24.94);
            });
            Generator<List<StopEventRecord>> events = Generator.listsOf(IntDistribution.uniform(1, 12), event)
                    .map(generated -> List.copyOf(generated.stream()
                            .collect(Collectors.toMap(
                                    StopEventRecord::eventTime,
                                    one -> one,
                                    (first, tied) -> first,
                                    LinkedHashMap::new))
                            .values()));
            long seed = Long.parseLong(System.getProperty("property.seed"));
            @SuppressWarnings("deprecation") // withSeed is deprecated to discourage a committed constant; this seed comes from the build, which prints it
            PropertyChecker.Parameters checker =
                    PropertyChecker.customized().withSeed(seed).withIterationCount(200);

            checker.forAll(events, generated -> {
                HaltedVehiclesBuffer applied = new HaltedVehiclesBuffer(RETENTION, WINDOW);
                generated.forEach(applied::apply);
                StopEventRecord newest = generated.stream()
                        .max((first, second) -> first.eventTime().compareTo(second.eventTime()))
                        .orElseThrow();
                return applied.snapshot().size() == (newest.type() == StopEventTypeEnum.ARRIVAL ? 1 : 0);
            });
        }

        /** The halt runs from SIX to SIX + 40 s. */
        @ParameterizedTest
        @CsvSource({
            "2026-12-07T17:59:59.999Z, 0",
            "2026-12-07T18:00:00Z, 1",
            "2026-12-07T18:00:39.999Z, 1",
            "2026-12-07T18:00:40Z, 0",
        })
        void haltsAt_aMomentAroundAHaltThatLaterEnded_listsItFromItsArrivalUntilItsDeparture(
                Instant at, int listed) {
            buffer.apply(arrival(SIX, 60.17, 24.94));
            buffer.apply(departure(SIX.plusSeconds(40), 60.20, 24.99));

            List<HaltChangeRecord> halts = buffer.haltsAt(at);

            assertThat(halts).hasSize(listed);
        }

        @Test
        void haltsAt_aMomentBeforeTheDeparture_givesTheHaltAsItRanThen() {
            buffer.apply(arrival(SIX, 60.17, 24.94));
            buffer.apply(departure(SIX.plusSeconds(40), 60.20, 24.99));

            List<HaltChangeRecord> halts = buffer.haltsAt(SIX.plusSeconds(10));

            assertThat(halts).containsExactly(new HaltChangeRecord(TRAM, "tram", true, SIX, 60.17, 24.94));
        }

        @Test
        void haltsAt_aMomentBeforeALaterArrivalReplacedTheHalt_givesTheFirstArrival() {
            buffer.apply(arrival(SIX, 60.17, 24.94));
            buffer.apply(arrival(SIX.plusSeconds(60), 60.18, 24.95));

            List<HaltChangeRecord> halts = buffer.haltsAt(SIX.plusSeconds(59));

            assertThat(halts).containsExactly(new HaltChangeRecord(TRAM, "tram", true, SIX, 60.17, 24.94));
        }

        @Test
        void haltsAt_theTimeALaterArrivalReplacedTheHalt_givesOnlyTheSecondArrival() {
            buffer.apply(arrival(SIX, 60.17, 24.94));
            buffer.apply(arrival(SIX.plusSeconds(60), 60.18, 24.95));

            List<HaltChangeRecord> halts = buffer.haltsAt(SIX.plusSeconds(60));

            assertThat(halts)
                    .containsExactly(new HaltChangeRecord(TRAM, "tram", true, SIX.plusSeconds(60), 60.18, 24.95));
        }

        @Test
        void snapshot_arrivalWithoutCoordinates_listsNoHalt() {
            buffer.apply(arrivalWithoutCoordinates(SIX));

            assertThat(buffer.snapshot()).isEmpty();
            assertThat(buffer.haltsAt(SIX)).isEmpty();
        }
    }

    @Nested
    class EndedHalts {

        @Test
        void endedSnapshot_afterAnArrivalAndItsDeparture_givesBothTimesAtTheArrivalsPosition() {
            buffer.apply(arrival(SIX, 60.17, 24.94));
            buffer.apply(departure(SIX.plusSeconds(40), 60.20, 24.99));

            List<EndedHaltRecord> ended = buffer.endedSnapshot();

            assertThat(ended)
                    .containsExactly(new EndedHaltRecord(TRAM, "tram", SIX, SIX.plusSeconds(40), 60.17, 24.94));
            assertThat(buffer.snapshot()).isEmpty();
        }

        @Test
        void endedSnapshot_departureInAnotherMode_givesTheDeparturesMode() {
            buffer.apply(arrival(SIX, 60.17, 24.94));
            buffer.apply(new StopEventRecord(
                    TRAM,
                    StopEventTypeEnum.DEPARTURE,
                    "bus",
                    SIX.plusSeconds(40),
                    SIX.plusSeconds(40),
                    60.17,
                    24.94));

            List<EndedHaltRecord> ended = buffer.endedSnapshot();

            assertThat(ended).extracting(EndedHaltRecord::mode).containsExactly("bus");
        }

        /** The Departure is at SIX + 40 s and the window 60 s, so it is last listed at SIX + 100 s. */
        @ParameterizedTest
        @CsvSource({"2026-12-07T18:01:40Z, 1", "2026-12-07T18:01:40.001Z, 0"})
        void endedSnapshot_newestEventTimeAroundAWindowAfterTheDeparture_listsTheHaltUpToTheWindow(
                Instant newest, int listed) {
            buffer.apply(arrival(SIX, 60.17, 24.94));
            buffer.apply(departure(SIX.plusSeconds(40), 60.17, 24.94));
            buffer.notePosition(OTHER, newest);

            List<EndedHaltRecord> ended = buffer.endedSnapshot();

            assertThat(ended).hasSize(listed);
        }

        /** The Departure is at SIX + 40 s and the window 60 s. */
        @ParameterizedTest
        @CsvSource({
            "2026-12-07T18:00:39.999Z, 0",
            "2026-12-07T18:00:40Z, 1",
            "2026-12-07T18:01:40Z, 1",
            "2026-12-07T18:01:40.001Z, 0",
        })
        void endedAt_aMomentAroundTheDeparture_listsTheHaltFromItsEndForAWindow(Instant at, int listed) {
            buffer.apply(arrival(SIX, 60.17, 24.94));
            buffer.apply(departure(SIX.plusSeconds(40), 60.17, 24.94));

            List<EndedHaltRecord> ended = buffer.endedAt(at);

            assertThat(ended).hasSize(listed);
        }

        @Test
        void endedAt_aHaltThatALaterArrivalReplaced_listsNoHalt() {
            buffer.apply(arrival(SIX, 60.17, 24.94));
            buffer.apply(arrival(SIX.plusSeconds(30), 60.18, 24.95));

            List<EndedHaltRecord> ended = buffer.endedAt(SIX.plusSeconds(40));

            assertThat(ended).isEmpty();
        }

        @Test
        void endedSnapshot_arrivalWithoutCoordinatesAndItsDeparture_listsNoHalt() {
            buffer.apply(arrivalWithoutCoordinates(SIX));
            buffer.apply(departure(SIX.plusSeconds(40), 60.17, 24.94));

            List<EndedHaltRecord> ended = buffer.endedSnapshot();

            assertThat(ended).isEmpty();
            assertThat(buffer.endedAt(SIX.plusSeconds(40))).isEmpty();
        }

        /** The restart limit of ADR-tech-0023: the replay starts after the Arrival. */
        @Test
        void endedSnapshot_departureWhoseArrivalWasNeverHeld_listsNoHalt() {
            buffer.apply(departure(SIX.plusSeconds(40), 60.17, 24.94));

            List<EndedHaltRecord> ended = buffer.endedSnapshot();

            assertThat(ended).isEmpty();
            assertThat(buffer.endedAt(SIX.plusSeconds(40))).isEmpty();
            assertThat(buffer.haltsAt(SIX.plusSeconds(39))).isEmpty();
            assertThat(buffer.snapshot()).isEmpty();
        }
    }

    /** The Arrival is the first Event time the buffer sees, so the sweeps fall from SIX + 180 s on. */
    @Nested
    class Retention {

        /**
         * The position of another Vehicle three minutes and a half before sets the sweeps to 18:00:30 and
         * 18:03:30, so one falls inside the halt after the Arrival has left the retention.
         */
        @Test
        void notePosition_throughAHaltLongerThanTheRetention_keepsIt() {
            haltAfterAnotherVehicleWasHeard();

            hearTheTramEveryThreeSecondsUntil(240);

            assertThat(buffer.snapshot()).containsExactly(new HaltChangeRecord(TRAM, "tram", true, SIX, 60.17, 24.94));
        }

        @Test
        void notePosition_ofAnotherVehicleAfterTheHaltedOneFellSilentForLongerThanTheRetention_dropsTheHalt() {
            buffer.apply(arrival(SIX, 60.17, 24.94));

            buffer.notePosition(OTHER, SIX.plusSeconds(181));

            assertThat(buffer.snapshot()).isEmpty();
        }

        @Test
        void notePosition_ofAnotherVehicleExactlyTheRetentionAfterTheHaltedOneWasHeard_keepsTheHalt() {
            buffer.apply(arrival(SIX, 60.17, 24.94));

            buffer.notePosition(OTHER, SIX.plusSeconds(180));

            assertThat(buffer.snapshot()).extracting(HaltChangeRecord::vehicle).containsExactly(TRAM);
        }

        /** The Vehicle keeps reporting; the sweep at SIX + 220 s or 221 s keeps what ended from 40 s or 41 s. */
        @ParameterizedTest
        @CsvSource({"220, 1", "221, 0"})
        void notePosition_sweepAroundARetentionAfterTheDeparture_keepsTheEndedHaltUpToTheRetention(
                long heardAt, int kept) {
            buffer.apply(arrival(SIX, 60.17, 24.94));
            buffer.apply(departure(SIX.plusSeconds(40), 60.17, 24.94));

            buffer.notePosition(TRAM, SIX.plusSeconds(heardAt));

            assertThat(buffer.endedAt(SIX.plusSeconds(40))).hasSize(kept);
        }

        @Test
        void notePosition_sweepMoreThanARetentionAfterAHaltWasReplaced_dropsTheReplacedHaltAlone() {
            buffer.apply(arrival(SIX, 60.17, 24.94));
            buffer.apply(arrival(SIX.plusSeconds(40), 60.18, 24.95));

            buffer.notePosition(TRAM, SIX.plusSeconds(221));

            assertThat(buffer.haltsAt(SIX)).isEmpty();
            assertThat(buffer.snapshot())
                    .containsExactly(new HaltChangeRecord(TRAM, "tram", true, SIX.plusSeconds(40), 60.18, 24.95));
        }

        @Test
        void notePosition_ofAnotherVehicleAfterOneFellSilent_dropsItsEndedAndRunningHalts() {
            buffer.apply(arrival(SIX, 60.17, 24.94));
            buffer.apply(departure(SIX.plusSeconds(40), 60.17, 24.94));
            buffer.apply(arrival(SIX.plusSeconds(50), 60.18, 24.95));

            buffer.notePosition(OTHER, SIX.plusSeconds(231));

            assertThat(buffer.endedAt(SIX.plusSeconds(40))).isEmpty();
            assertThat(buffer.snapshot()).isEmpty();
        }
    }

    private void haltAfterAnotherVehicleWasHeard() {
        buffer.notePosition(OTHER, Instant.parse("2026-12-07T17:57:30Z"));
        buffer.apply(arrival(SIX, 60.17, 24.94));
    }

    private void hearTheTramEveryThreeSecondsUntil(int lastSecond) {
        for (int second = 3; second <= lastSecond; second += 3) {
            buffer.notePosition(TRAM, SIX.plusSeconds(second));
        }
    }

    private static StopEventRecord arrival(Instant eventTime, double latitude, double longitude) {
        return new StopEventRecord(TRAM, StopEventTypeEnum.ARRIVAL, "tram", eventTime, eventTime, latitude, longitude);
    }

    private static StopEventRecord arrivalWithoutCoordinates(Instant eventTime) {
        return new StopEventRecord(TRAM, StopEventTypeEnum.ARRIVAL, "tram", eventTime, eventTime, null, null);
    }

    private static StopEventRecord departure(Instant eventTime, double latitude, double longitude) {
        return new StopEventRecord(TRAM, StopEventTypeEnum.DEPARTURE, "tram", eventTime, eventTime, latitude, longitude);
    }
}
