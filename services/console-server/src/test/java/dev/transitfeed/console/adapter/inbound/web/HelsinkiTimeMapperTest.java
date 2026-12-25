package dev.transitfeed.console.adapter.inbound.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.LocalDateTime;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class HelsinkiTimeMapperTest {

    /**
     * Finland is at +02:00 in winter and +03:00 in summer. The clock jumps from 03:00 to 04:00 on
     * 2027-03-28 and goes back from 04:00 to 03:00 on 2026-10-25.
     */
    @ParameterizedTest(name = "{0} in Helsinki is {1}: {2}")
    @CsvSource({
        "2026-12-21T12:00:00, 2026-12-21T10:00:00Z, winter",
        "2026-07-01T12:00:00, 2026-07-01T09:00:00Z, summer",
        "2027-03-28T03:30:00, 2027-03-28T01:30:00Z, the spring gap resolves forward by its length",
        "2026-10-25T03:30:00, 2026-10-25T00:30:00Z, the autumn overlap resolves to the earlier offset",
    })
    void toInstant_helsinkiLocalTime_givesItsInstant(LocalDateTime local, Instant expected, String why) {
        Instant instant = new HelsinkiTimeMapper().toInstant(local);

        assertThat(instant).isEqualTo(expected);
    }
}
