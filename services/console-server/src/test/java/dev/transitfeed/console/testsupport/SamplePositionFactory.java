package dev.transitfeed.console.testsupport;

import dev.transitfeed.console.domain.records.PositionReportRecord;
import dev.transitfeed.console.domain.records.VehicleIdRecord;
import java.time.Instant;
import org.jspecify.annotations.Nullable;

/** Position reports with the example values the Avro doc strings give (operator 0055, vehicle 01216). */
public final class SamplePositionFactory {

    public static final String OPERATOR_ID = "0055";
    public static final String VEHICLE_NUMBER = "01216";

    private SamplePositionFactory() {}

    public static PositionReportRecord report() {
        return report(VEHICLE_NUMBER, null);
    }

    /** A report whose Ingest time equals its Event time, at the given position. */
    public static PositionReportRecord report(String vehicleNumber, Instant eventTime, double latitude, double longitude) {
        return new PositionReportRecord(
                new VehicleIdRecord(OPERATOR_ID, vehicleNumber),
                "bus",
                "2550",
                null,
                1,
                90,
                5.5,
                57,
                latitude,
                longitude,
                eventTime,
                eventTime);
    }

    /** A report for the given vehicle whose designation, when given, is as long as the caller needs. */
    public static PositionReportRecord report(String vehicleNumber, @Nullable String designation) {
        return new PositionReportRecord(
                new VehicleIdRecord(OPERATOR_ID, vehicleNumber),
                "bus",
                "2550",
                designation,
                1,
                90,
                5.5,
                57,
                60.1699,
                24.9384,
                Instant.parse("2026-11-25T10:00:00Z"),
                Instant.parse("2026-11-25T10:00:01.250Z"));
    }
}
