package dev.transitfeed.console.config;

import dev.transitfeed.console.config.records.PageSettingsRecord;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Stream;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;

/** Which pages of other origins may read the API: CORS, for the page that is served from elsewhere. */
@Configuration(proxyBeanMethods = false)
public class PageConfig {

    // Behind the security headers and ahead of every filter that answers by itself, so that the page can
    // also read a refusal. A request of any other origin is answered 403 here and goes no further.
    @Bean
    FilterRegistrationBean<CorsFilter> pageCorsFilter(PlatformSettingsRecord settings) {
        CorsConfiguration cors = new CorsConfiguration();
        cors.setAllowedOrigins(listOrigins(settings.page()));
        cors.setAllowedMethods(List.of(HttpMethod.GET.name()));
        cors.setExposedHeaders(List.of(HttpHeaders.RETRY_AFTER));
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", cors);
        FilterRegistrationBean<CorsFilter> registration = new FilterRegistrationBean<>(new CorsFilter(source));
        registration.setOrder(Ordered.HIGHEST_PRECEDENCE + 1);
        return registration;
    }

    private static List<String> listOrigins(PageSettingsRecord page) {
        return Stream.concat(Stream.of(page.url()), Arrays.stream(page.extraOrigins().split(" ")))
                .filter(origin -> !origin.isEmpty())
                .toList();
    }
}
