package dev.transitfeed.console.adapter.outbound.history;

import dev.transitfeed.console.adapter.outbound.history.records.ReaderMomentRecord;
import dev.transitfeed.console.application.exceptions.HistoryRefusedException;
import dev.transitfeed.console.application.exceptions.HistoryUnavailableException;
import dev.transitfeed.console.application.exceptions.MomentBeforeHistoryException;
import dev.transitfeed.console.application.port.outbound.FetchHistoryMomentPort;
import dev.transitfeed.console.application.records.HistoryMomentRecord;
import java.time.Instant;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

/** Asks the history reader for one moment and takes its answer whole or not at all. */
public final class HistoryMomentReader implements FetchHistoryMomentPort {

    /**
     * Jackson lets a surplus field pass, and an absent object or text as null, unless told otherwise.
     * An absent number it refuses by default.
     */
    private static final JsonMapper WHOLE_ANSWER = JsonMapper.builder()
            .enable(
                    DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES,
                    DeserializationFeature.FAIL_ON_NULL_CREATOR_PROPERTIES)
            .build();

    private final RestClient reader;

    public HistoryMomentReader(RestClient reader) {
        this.reader = reader;
    }

    @Override
    public HistoryMomentRecord fetch(Instant at) {
        try {
            String answer = reader.get()
                    .uri(uri -> uri.path("/api/v1/snapshots:lookup")
                            .queryParam("at", at.toEpochMilli())
                            .build())
                    .retrieve()
                    .body(String.class);
            return WHOLE_ANSWER.readValue(answer, ReaderMomentRecord.class).toMoment();
        } catch (HttpClientErrorException.NotFound beforeHistory) {
            throw new MomentBeforeHistoryException(beforeHistory);
        } catch (HttpServerErrorException.ServiceUnavailable refused) {
            throw new HistoryRefusedException(refused);
        } catch (RestClientException | JacksonException | IllegalArgumentException failure) {
            throw new HistoryUnavailableException(failure);
        }
    }
}
