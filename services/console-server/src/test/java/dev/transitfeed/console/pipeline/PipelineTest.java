package dev.transitfeed.console.pipeline;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.model.Origin;
import dev.transitfeed.console.model.PositionReport;
import dev.transitfeed.events.VehiclePosition;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.jetbrains.jetCheck.Generator;
import org.jetbrains.jetCheck.IntDistribution;
import org.jetbrains.jetCheck.PropertyChecker;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;

class PipelineTest {

    private final List<PositionReport> remembered = new ArrayList<>();
    private final List<PositionReport> published = new ArrayList<>();
    private final Pipeline pipeline = new Pipeline(remembered::add, published::add);

    @Test
    void run_historyRecordWithCoordinates_reachesTheRememberPortOnly() {
        VehiclePosition record = record("01216", 60.1699, 24.9384);

        pipeline.run(record, Origin.HISTORY);

        assertThat(remembered).extracting(report -> report.vehicleId().vehicleNumber()).containsExactly("01216");
        assertThat(published).isEmpty();
    }

    @Test
    void run_liveRecordWithCoordinates_reachesThePublishPortOnly() {
        VehiclePosition record = record("01216", 60.1699, 24.9384);

        pipeline.run(record, Origin.LIVE);

        assertThat(published).extracting(report -> report.vehicleId().vehicleNumber()).containsExactly("01216");
        assertThat(remembered).isEmpty();
    }

    @Test
    void run_recordWithoutCoordinates_reachesNeitherPort() {
        VehiclePosition record = record("01216", null, 24.9384);

        pipeline.run(record, Origin.LIVE);

        assertThat(remembered).isEmpty();
        assertThat(published).isEmpty();
    }

    private record Input(boolean hasLatitude, boolean hasLongitude, Origin origin) {}

    private static final Generator<List<Input>> INPUTS = Generator.listsOf(
            IntDistribution.uniform(0, 40),
            Generator.from(data -> new Input(
                    data.generate(Generator.booleans()),
                    data.generate(Generator.booleans()),
                    data.generate(Generator.sampledFrom(Origin.HISTORY, Origin.LIVE)))));

    /** Each record's vehicle number is its index, which leads a handed-on report back to its input. */
    @Test
    void run_anyRecords_handsOnThoseWithCoordinatesAndRemembersNoLiveOne() {
        long seed = Long.parseLong(System.getProperty("property.seed"));
        // withSeed is deprecated to discourage a committed constant; this seed comes from the build, which prints it.
        @SuppressWarnings("deprecation")
        PropertyChecker.Parameters checker = PropertyChecker.customized().withSeed(seed).withIterationCount(200);

        checker.forAll(INPUTS, inputs -> {
            List<PositionReport> kept = new ArrayList<>();
            List<PositionReport> pushed = new ArrayList<>();
            Pipeline generated = new Pipeline(kept::add, pushed::add);
            for (int index = 0; index < inputs.size(); index++) {
                Input input = inputs.get(index);
                generated.run(
                        record(
                                String.valueOf(index),
                                input.hasLatitude() ? 60.1699 : null,
                                input.hasLongitude() ? 24.9384 : null),
                        input.origin());
            }
            long withCoordinates =
                    inputs.stream().filter(input -> input.hasLatitude() && input.hasLongitude()).count();
            return kept.size() + pushed.size() == withCoordinates
                    && kept.stream().noneMatch(report ->
                            inputs.get(Integer.parseInt(report.vehicleId().vehicleNumber())).origin() == Origin.LIVE);
        });
    }

    private static VehiclePosition record(
            String vehicleNumber, @Nullable Double latitude, @Nullable Double longitude) {
        return new VehiclePosition(
                "0055", vehicleNumber, null, "bus", "2550", "55", 1, null, null, null, null,
                Instant.parse("2026-11-25T10:00:00Z"), Instant.parse("2026-11-25T10:00:00.250Z"),
                latitude, longitude, 90, 5.5, 57);
    }
}
