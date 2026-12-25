package dev.transitfeed.console.testsupport;

import com.networknt.schema.Error;
import com.networknt.schema.InputFormat;
import com.networknt.schema.Schema;
import com.networknt.schema.SchemaRegistry;
import com.networknt.schema.SpecificationVersion;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

/** The contracts of what console-server sends, read from the repository files and not restated here. */
public final class PushContractValidator {

    private static final Schema POSITION_SCHEMA = load("vehicle-position-event");
    private static final Schema BACKLOG_SCHEMA = load("vehicle-backlog-event");

    private static final Schema HALT_SCHEMA = load("vehicle-halt-event");

    private static final Schema SERVER_TIME_SCHEMA = load("server-time");

    private static final Schema HISTORY_MOMENT_SCHEMA = load("history-moment");

    private static final Schema HISTORY_GAPS_SCHEMA = load("history-gaps");

    private PushContractValidator() {}

    public static List<String> historyGapsViolations(String json) {
        return violations(HISTORY_GAPS_SCHEMA, json);
    }

    public static List<String> historyMomentViolations(String json) {
        return violations(HISTORY_MOMENT_SCHEMA, json);
    }

    public static List<String> serverTimeViolations(String json) {
        return violations(SERVER_TIME_SCHEMA, json);
    }

    public static List<String> haltViolations(String json) {
        return violations(HALT_SCHEMA, json);
    }

    public static List<String> violations(String json) {
        return violations(POSITION_SCHEMA, json);
    }

    public static List<String> backlogViolations(String json) {
        return violations(BACKLOG_SCHEMA, json);
    }

    /** Format assertions are on, so that a bad date-time counts. */
    private static List<String> violations(Schema schema, String json) {
        List<Error> errors =
                schema.validate(
                        json,
                        InputFormat.JSON,
                        context -> context.executionConfig(config -> config.formatAssertionsEnabled(true)));
        return errors.stream().map(Error::toString).toList();
    }

    private static Schema load(String message) {
        Path schemaFile =
                Path.of(System.getProperty("user.dir"))
                        .resolve("../../contracts/" + message + ".schema.json")
                        .normalize();
        try {
            return SchemaRegistry.withDefaultDialect(SpecificationVersion.DRAFT_2020_12)
                    .getSchema(Files.readString(schemaFile));
        } catch (IOException unreadable) {
            throw new UncheckedIOException("cannot read " + schemaFile, unreadable);
        }
    }
}
