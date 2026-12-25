package dev.transitfeed.console.config;

import dev.transitfeed.console.adapter.outbound.history.HistoryMomentReader;
import dev.transitfeed.console.application.StreamBacklogBuffer;
import dev.transitfeed.console.application.port.inbound.ReadHistoryMomentPort;
import dev.transitfeed.console.application.port.outbound.FetchHistoryMomentPort;
import dev.transitfeed.console.application.service.ReadHistoryMomentService;
import dev.transitfeed.console.config.records.HistorySettingsRecord;
import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import java.net.http.HttpClient;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration(proxyBeanMethods = false)
public class HistoryConfig {

    @Bean
    FetchHistoryMomentPort fetchHistoryMomentPort(PlatformSettingsRecord settings) {
        HistorySettingsRecord history = settings.history();
        // HTTP/1.1: over plain text the client would otherwise offer HTTP/2 on every request, which
        // the reader's server does not speak.
        JdkClientHttpRequestFactory requests = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(history.connectTimeout())
                .build());
        requests.setReadTimeout(history.readTimeout());
        return new HistoryMomentReader(RestClient.builder()
                .baseUrl(history.readerUrl())
                .requestFactory(requests)
                .build());
    }

    @Bean
    ReadHistoryMomentPort readHistoryMomentPort(
            StreamBacklogBuffer streamBacklog, FetchHistoryMomentPort fetchHistoryMoment) {
        return new ReadHistoryMomentService(streamBacklog, fetchHistoryMoment);
    }
}
