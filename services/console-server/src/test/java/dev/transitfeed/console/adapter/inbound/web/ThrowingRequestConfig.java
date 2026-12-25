package dev.transitfeed.console.adapter.inbound.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * A request with the parameter {@code fail} throws inside the dispatcher, so the exception leaves the
 * filter chain as one of the application's own would.
 */
@TestConfiguration(proxyBeanMethods = false)
class ThrowingRequestConfig {

    @Bean
    WebMvcConfigurer throwingRequests() {
        return new WebMvcConfigurer() {
            @Override
            public void addInterceptors(InterceptorRegistry registry) {
                registry.addInterceptor(new HandlerInterceptor() {
                    @Override
                    public boolean preHandle(
                            HttpServletRequest request, HttpServletResponse response, Object handler) {
                        if (request.getParameter("fail") != null) {
                            throw new IllegalStateException("asked to fail");
                        }
                        return true;
                    }
                });
            }
        };
    }
}
