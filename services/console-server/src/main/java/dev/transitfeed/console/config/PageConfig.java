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
import org.springframework.http.HttpStatus;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;
import org.springframework.web.servlet.config.annotation.ViewControllerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * What the server does for its page, which is served from elsewhere: it lets the page read the API
 * (CORS), and it leads whoever opens the server's own address to the page.
 */
@Configuration(proxyBeanMethods = false)
public class PageConfig implements WebMvcConfigurer {

    private final String pageUrl;

    public PageConfig(PlatformSettingsRecord settings) {
        this.pageUrl = settings.page().url();
    }

    // The server once served the page at this address. The redirect is a temporary one, so that no
    // browser remembers it past a move of the page. The query goes with it, appended and never read.
    @Override
    public void addViewControllers(ViewControllerRegistry registry) {
        registry.addRedirectViewController("/", pageUrl)
                .setKeepQueryParams(true)
                .setStatusCode(HttpStatus.FOUND);
    }

    // Behind the security headers and ahead of every filter that answers by itself, so that the page can
    // also read a refusal of the server's. An answer Traefik sends by itself (429 of its limits, 502 while a
    // pod is replaced) has no CORS header, so the page sees a failed request. A request of any other origin is
    // answered 403 here and goes no further.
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
