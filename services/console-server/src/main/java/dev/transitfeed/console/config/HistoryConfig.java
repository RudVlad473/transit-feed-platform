package dev.transitfeed.console.config;

import dev.transitfeed.console.adapter.inbound.web.HistoryMomentsController;
import dev.transitfeed.console.adapter.inbound.web.HistoryMomentsLimitFilter;
import dev.transitfeed.console.adapter.outbound.history.HistoryGapsReader;
import dev.transitfeed.console.adapter.outbound.history.HistoryMomentReader;
import dev.transitfeed.console.application.StreamBacklogBuffer;
import dev.transitfeed.console.application.port.inbound.ReadHistoryGapsPort;
import dev.transitfeed.console.application.port.inbound.ReadHistoryMomentPort;
import dev.transitfeed.console.application.port.outbound.FetchHistoryGapsPort;
import dev.transitfeed.console.application.port.outbound.FetchHistoryMomentPort;
import dev.transitfeed.console.application.service.ReadHistoryGapsService;
import dev.transitfeed.console.application.service.ReadHistoryMomentService;
import dev.transitfeed.console.config.records.HistorySettingsRecord;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import java.net.http.HttpClient;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration(proxyBeanMethods = false)
public class HistoryConfig {

    @Bean
    FetchHistoryMomentPort fetchHistoryMomentPort(PlatformSettingsRecord settings) {
        return new HistoryMomentReader(historyReader(settings.history()));
    }

    @Bean
    FetchHistoryGapsPort fetchHistoryGapsPort(PlatformSettingsRecord settings) {
        return new HistoryGapsReader(historyReader(settings.history()));
    }

    @Bean
    ReadHistoryMomentPort readHistoryMomentPort(
            StreamBacklogBuffer streamBacklog, FetchHistoryMomentPort fetchHistoryMoment) {
        return new ReadHistoryMomentService(streamBacklog, fetchHistoryMoment);
    }

    @Bean
    ReadHistoryGapsPort readHistoryGapsPort(
            StreamBacklogBuffer streamBacklog, FetchHistoryGapsPort fetchHistoryGaps) {
        return new ReadHistoryGapsService(streamBacklog, fetchHistoryGaps);
    }

    // Registered by URL pattern: the container matches the decoded path without its `;` parts, as the
    // controller's mapping does, so another spelling of the path is counted too.
    @Bean
    FilterRegistrationBean<HistoryMomentsLimitFilter> historyMomentsLimitFilter(PlatformSettingsRecord settings) {
        FilterRegistrationBean<HistoryMomentsLimitFilter> registration =
                new FilterRegistrationBean<>(new HistoryMomentsLimitFilter(settings.history()));
        registration.addUrlPatterns(HistoryMomentsController.PATH);
        return registration;
    }

    private static RestClient historyReader(HistorySettingsRecord history) {
        // HTTP/1.1: over plain text the client would otherwise offer HTTP/2 on every request, which
        // the reader's server does not speak.
        JdkClientHttpRequestFactory requests = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(history.connectTimeout())
                .build());
        requests.setReadTimeout(history.readTimeout());
        return RestClient.builder()
                .baseUrl(history.readerUrl())
                .requestFactory(requests)
                .build();
    }
}
