package dev.transitfeed.console.testsupport;

import static org.assertj.core.api.Assertions.fail;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Reads the repository's project.toml, which console-server does not read at run time. */
public final class ProjectTomlReader {

    private ProjectTomlReader() {}

    /**
     * The whole number of seconds at the key in the table. Fails when the file does not exist or the
     * table has no such key: no default of 0.
     */
    public static long loadSeconds(String table, String key) throws IOException {
        Path projectToml = Path.of(System.getProperty("user.dir")).resolve("../../project.toml").normalize();
        Pattern assignment = Pattern.compile(Pattern.quote(key) + "\\s*=\\s*(\\d+)\\s*(#.*)?");
        boolean inTable = false;
        for (String line : Files.readAllLines(projectToml)) {
            String trimmed = line.strip();
            if (trimmed.startsWith("[")) {
                inTable = trimmed.equals("[" + table + "]");
                continue;
            }
            Matcher value = assignment.matcher(trimmed);
            if (inTable && value.matches()) {
                return Long.parseLong(value.group(1));
            }
        }
        return fail("%s has no %s in its [%s] table", projectToml, key, table);
    }
}
