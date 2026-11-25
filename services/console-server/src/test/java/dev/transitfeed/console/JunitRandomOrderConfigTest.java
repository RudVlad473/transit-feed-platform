package dev.transitfeed.console;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;
import java.util.Properties;
import org.junit.jupiter.api.Test;

class JunitRandomOrderConfigTest {

    @Test
    void junitPlatformProperties_orderTestsAndClasses_randomly() throws IOException {
        Properties properties = new Properties();
        try (InputStream stream =
                JunitRandomOrderConfigTest.class.getResourceAsStream("/junit-platform.properties")) {
            assertThat(stream).as("junit-platform.properties on the test classpath").isNotNull();
            properties.load(stream);
        }

        assertThat(properties.getProperty("junit.jupiter.testmethod.order.default"))
                .isEqualTo("org.junit.jupiter.api.MethodOrderer$Random");
        assertThat(properties.getProperty("junit.jupiter.testclass.order.default"))
                .isEqualTo("org.junit.jupiter.api.ClassOrderer$Random");
    }
}
