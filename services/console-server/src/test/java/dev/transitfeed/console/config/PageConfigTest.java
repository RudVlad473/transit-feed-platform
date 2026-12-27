package dev.transitfeed.console.config;

import static org.assertj.core.api.Assertions.assertThat;

import dev.transitfeed.console.testsupport.BoundSettingsConfig;
import dev.transitfeed.console.testsupport.OriginClient;
import dev.transitfeed.console.testsupport.SseTestClient;
import dev.transitfeed.console.testsupport.ThrowingRequestConfig;
import java.io.IOException;
import java.io.InputStream;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;

/** Which pages of other origins may read the API, and where the server's own address leads, over real HTTP. */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
            "platform.page.url=https://page.example.test",
            "platform.page.extra-origins=https://other.example.test http://127.0.0.1:5999"
        })
@Import(ThrowingRequestConfig.class)
class PageConfigTest {

    private static final String PAGE = "https://page.example.test";
    private static final String SERVER_TIME = "/api/v1/serverTime";

    @LocalServerPort private int port;

    @Nested
    class AnAllowedOrigin {

        @Test
        void stream_namesThePageOriginOnceAndNoCredentials_whenThePageAsks() throws Exception {
            HttpResponse<InputStream> response = ask(SseTestClient.STREAM_PATH, PAGE);

            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(response.headers().allValues("Access-Control-Allow-Origin"))
                    .containsExactly("https://page.example.test");
            assertThat(response.headers().allValues("Access-Control-Allow-Credentials")).isEmpty();
        }

        @ParameterizedTest
        @ValueSource(strings = {"https://other.example.test", "http://127.0.0.1:5999"})
        void api_namesAnExtraOrigin_whenItAsks(String origin) throws Exception {
            HttpResponse<InputStream> response = ask(SERVER_TIME, origin);

            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(response.headers().allValues("Access-Control-Allow-Origin"))
                    .containsExactly(origin);
        }

        @Test
        void api_namesThePageOrigin_whenTheRequestFails() throws Exception {
            HttpResponse<InputStream> response = ask(SERVER_TIME + "?fail=1", PAGE);

            assertThat(response.statusCode()).isEqualTo(500);
            assertThat(response.headers().allValues("Access-Control-Allow-Origin"))
                    .containsExactly("https://page.example.test");
        }

        @ParameterizedTest
        @ValueSource(strings = {"HEAD", "POST"})
        void api_refusesThePage_forAMethodOtherThanGet(String method) throws Exception {
            HttpResponse<InputStream> response = OriginClient.askWithMethod(port, SERVER_TIME, PAGE, method);

            assertThat(response.statusCode()).isEqualTo(403);
            assertThat(response.headers().allValues("Access-Control-Allow-Origin")).isEmpty();
        }
    }

    @Nested
    class AnyOtherOrigin {

        @ParameterizedTest(name = "{0}: {1}")
        @CsvSource({
            "a look-alike that begins with the page's, https://page.example.test.evil.test",
            "another port of the page's, https://page.example.test:8443",
            "the page's over plain HTTP, http://page.example.test",
            "an opaque origin, null"
        })
        void api_refusesAnOriginNotListed(String kind, String origin) throws Exception {
            HttpResponse<InputStream> response = ask(SERVER_TIME, origin);

            assertThat(response.statusCode()).isEqualTo(403);
            assertThat(response.headers().allValues("Access-Control-Allow-Origin")).isEmpty();
        }

        @Test
        void api_answersWithoutTheHeader_whenTheRequestNamesNoOrigin() throws Exception {
            HttpResponse<InputStream> response = OriginClient.ask(port, SERVER_TIME);

            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(response.headers().allValues("Access-Control-Allow-Origin")).isEmpty();
        }
    }

    @Nested
    class TheServersOwnAddress {

        @ParameterizedTest(name = "{0}: {1}")
        @CsvSource({
            "no query, /, https://page.example.test",
            "a query of the page's, /?debug=1, https://page.example.test?debug=1",
            "a query that looks like an address, /?next=//evil.test, https://page.example.test?next=//evil.test"
        })
        void root_redirectsToThePage_whateverTheQuery(String kind, String path, String location) throws Exception {
            HttpResponse<InputStream> response = OriginClient.ask(port, path);

            assertThat(response.statusCode()).isEqualTo(302);
            assertThat(response.headers().allValues("Location")).containsExactly(location);
        }
    }

    @Nested
    class TheSetting {

        private final ApplicationContextRunner server = new ApplicationContextRunner()
                .withUserConfiguration(BoundSettingsConfig.class)
                .withPropertyValues(
                        "platform.kafka.bootstrap-servers=localhost:9092",
                        "platform.kafka.schema-registry-url=http://localhost:8081");

        @ParameterizedTest
        @CsvSource({
            "url, ''",
            "url, https://page.example.test/",
            "url, https://*.example.test",
            "url, https://page.example.test; script-src *",
            "url, https://page.example.test https://other.example.test",
            "extra-origins, https://page.example.test/app",
            "extra-origins, *",
            "extra-origins, https://page.example.test; script-src *"
        })
        void startup_fails_whenASettingIsNoOrigin(String setting, String value) {
            ApplicationContextRunner configured = server.withPropertyValues(
                    "platform.page.url=https://page.example.test", "platform.page." + setting + "=" + value);

            configured.run(context -> assertThat(context)
                    .getFailure()
                    .hasStackTraceContaining("on field 'page." + (setting.equals("url") ? "url" : "extraOrigins") + "'"));
        }

        @Test
        void startup_fails_whenNoSettingNamesThePage() {
            server.run(context -> assertThat(context).getFailure().hasStackTraceContaining("on field 'page.url'"));
        }

        @Test
        void startup_succeeds_whenBothSettingsAreOrigins() {
            ApplicationContextRunner configured = server.withPropertyValues(
                    "platform.page.url=https://page.example.test",
                    "platform.page.extra-origins=https://other.example.test http://127.0.0.1:5999");

            configured.run(context -> assertThat(context).hasNotFailed());
        }
    }

    private HttpResponse<InputStream> ask(String path, String origin) throws IOException, InterruptedException {
        return OriginClient.ask(port, path, origin);
    }
}
