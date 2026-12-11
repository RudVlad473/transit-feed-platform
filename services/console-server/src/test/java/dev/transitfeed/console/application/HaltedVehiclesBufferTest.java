package dev.transitfeed.console.application;

import static org.assertj.core.api.Assertions.assertThat;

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
import org.junit.jupiter.api.Test;

class HaltedVehiclesBufferTest {

    private static final Duration WINDOW = Duration.ofMinutes(3);
    private static final VehicleIdRecord TRAM = new VehicleIdRecord("0055", "01216");
    private static final VehicleIdRecord OTHER = new VehicleIdRecord("0055", "00901");
    private static final Instant SIX = Instant.parse("2026-12-07T18:00:00Z");

    private final HaltedVehiclesBuffer buffer = new HaltedVehiclesBuffer(WINDOW);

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

        assertThat(change).contains(new HaltChangeRecord(TRAM, "tram", true, SIX.plusSeconds(60), 60.18, 24.95));
    }

    @Test
    void apply_anArrivalOlderThanTheHeldDeparture_returnsNoChangeAndStaysNotHalted() {
        buffer.apply(departure(SIX.plusSeconds(30), 60.17, 24.94));

        Optional<HaltChangeRecord> change = buffer.apply(arrival(SIX.plusSeconds(20), 60.17, 24.94));

        assertThat(change).isEmpty();
        assertThat(buffer.snapshot()).isEmpty();
    }

    /**
     * The position of another Vehicle three minutes and a half before sets the sweeps to 18:00:30 and
     * 18:03:30, so one falls inside the halt after the Arrival has left the window.
     */
    @Test
    void notePosition_throughAHaltLongerThanTheWindow_keepsIt() {
        haltAfterAnotherVehicleWasHeard();

        hearTheTramEveryThreeSecondsUntil(240);

        assertThat(buffer.snapshot()).containsExactly(new HaltChangeRecord(TRAM, "tram", true, SIX, 60.17, 24.94));
    }

    @Test
    void apply_departureAfterAHaltLongerThanTheWindow_returnsTheEndOfTheHalt() {
        haltAfterAnotherVehicleWasHeard();
        hearTheTramEveryThreeSecondsUntil(240);

        Optional<HaltChangeRecord> change = buffer.apply(departure(SIX.plusSeconds(245), 60.17, 24.94));

        assertThat(change).contains(new HaltChangeRecord(TRAM, "tram", false, SIX.plusSeconds(245), 60.17, 24.94));
    }

    @Test
    void notePosition_ofAnotherVehicleAfterTheHaltedOneFellSilentForLongerThanTheWindow_dropsTheHalt() {
        buffer.apply(arrival(SIX, 60.17, 24.94));

        buffer.notePosition(OTHER, SIX.plusSeconds(181));

        assertThat(buffer.snapshot()).isEmpty();
    }

    @Test
    void notePosition_ofAnotherVehicleExactlyTheWindowAfterTheHaltedOneWasHeard_keepsTheHalt() {
        buffer.apply(arrival(SIX, 60.17, 24.94));

        buffer.notePosition(OTHER, SIX.plusSeconds(180));

        assertThat(buffer.snapshot()).extracting(HaltChangeRecord::vehicle).containsExactly(TRAM);
    }

    @Test
    void notePosition_ofAVehicleWithNoStopEvent_createsNoHalt() {
        buffer.notePosition(TRAM, SIX);

        assertThat(buffer.snapshot()).isEmpty();
    }

    /** The Event times are distinct and within one window, so nothing ties and nothing is swept. */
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
                                StopEventRecord::eventTime, one -> one, (first, tied) -> first, LinkedHashMap::new))
                        .values()));
        long seed = Long.parseLong(System.getProperty("property.seed"));
        @SuppressWarnings("deprecation") // withSeed is deprecated to discourage a committed constant; this seed comes from the build, which prints it
        PropertyChecker.Parameters checker = PropertyChecker.customized().withSeed(seed).withIterationCount(200);

        checker.forAll(events, generated -> {
            HaltedVehiclesBuffer applied = new HaltedVehiclesBuffer(WINDOW);
            generated.forEach(applied::apply);
            StopEventRecord newest = generated.stream()
                    .max((first, second) -> first.eventTime().compareTo(second.eventTime()))
                    .orElseThrow();
            return applied.snapshot().size() == (newest.type() == StopEventTypeEnum.ARRIVAL ? 1 : 0);
        });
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

    private static StopEventRecord departure(Instant eventTime, double latitude, double longitude) {
        return new StopEventRecord(TRAM, StopEventTypeEnum.DEPARTURE, "tram", eventTime, eventTime, latitude, longitude);
    }
}
