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

/** The push-message contract of plan 01-07, read from the repository file and not restated here. */
public final class PushContract {

    private static final Path SCHEMA_FILE =
            Path.of(System.getProperty("user.dir"))
                    .resolve("../../contracts/vehicle-position-event.schema.json")
                    .normalize();

    private static final Schema SCHEMA = load();

    private PushContract() {}

    /** Every violation of the contract, with format assertions on so that a bad date-time counts. */
    public static List<String> violations(String json) {
        List<Error> errors =
                SCHEMA.validate(
                        json,
                        InputFormat.JSON,
                        context -> context.executionConfig(config -> config.formatAssertionsEnabled(true)));
        return errors.stream().map(Error::toString).toList();
    }

    private static Schema load() {
        try {
            return SchemaRegistry.withDefaultDialect(SpecificationVersion.DRAFT_2020_12)
                    .getSchema(Files.readString(SCHEMA_FILE));
        } catch (IOException unreadable) {
            throw new UncheckedIOException("cannot read " + SCHEMA_FILE, unreadable);
        }
    }
}
