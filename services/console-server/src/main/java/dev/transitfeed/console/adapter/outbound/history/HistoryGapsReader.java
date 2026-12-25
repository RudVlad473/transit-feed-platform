package dev.transitfeed.console.adapter.outbound.history;

import dev.transitfeed.console.adapter.outbound.history.records.ReaderGapsRecord;
import dev.transitfeed.console.application.exceptions.HistoryRefusedException;
import dev.transitfeed.console.application.exceptions.HistoryUnavailableException;
import dev.transitfeed.console.application.port.outbound.FetchHistoryGapsPort;
import dev.transitfeed.console.application.records.HistoryGapsRecord;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

/** Asks the history reader for the history's bounds and gaps and takes its answer whole or not at all. */
public final class HistoryGapsReader implements FetchHistoryGapsPort {

    /**
     * Jackson lets a surplus field pass, and an absent one as null, unless told otherwise. A null is
     * allowed where the contract has one; the records refuse the others.
     */
    private static final JsonMapper WHOLE_ANSWER = JsonMapper.builder()
            .enable(
                    DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES,
                    DeserializationFeature.FAIL_ON_MISSING_CREATOR_PROPERTIES)
            .build();

    private final RestClient reader;

    public HistoryGapsReader(RestClient reader) {
        this.reader = reader;
    }

    @Override
    public HistoryGapsRecord fetch() {
        try {
            String answer = reader.get().uri("/api/v1/recordingHistory").retrieve().body(String.class);
            return WHOLE_ANSWER.readValue(answer, ReaderGapsRecord.class).toGaps();
        } catch (HttpServerErrorException.ServiceUnavailable refused) {
            throw new HistoryRefusedException(refused);
        } catch (RestClientException | JacksonException | IllegalArgumentException failure) {
            throw new HistoryUnavailableException(failure);
        }
    }
}
