package dev.transitfeed.console.adapter.inbound.web;

import dev.transitfeed.console.config.records.PlatformSettingsRecord;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Limits a page this server hosts to its own origin plus the configured map origins, on every response.
 * No CORS header is sent here: which pages of other origins may read the API is PageConfig's.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class SecurityHeadersFilter extends OncePerRequestFilter {

    private final String contentSecurityPolicy;

    public SecurityHeadersFilter(PlatformSettingsRecord settings) {
        String extras = settings.csp().extraOrigins().isBlank() ? "" : " " + settings.csp().extraOrigins().trim();
        this.contentSecurityPolicy =
                String.join(
                        "; ",
                        "default-src 'none'",
                        "script-src 'self'",
                        // MapLibre and React write inline styles, so style-src cannot drop 'unsafe-inline'.
                        "style-src 'self' 'unsafe-inline'",
                        "img-src 'self' data: blob:" + extras,
                        "font-src 'self'" + extras,
                        "connect-src 'self'" + extras,
                        // MapLibre 6 starts its tile worker from a same-origin script, not a blob.
                        "worker-src 'self' blob:",
                        "child-src blob:",
                        "base-uri 'none'",
                        "form-action 'none'",
                        "frame-ancestors 'none'");
    }

    @Override
    protected boolean shouldNotFilterErrorDispatch() {
        return false;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        response.setHeader("Content-Security-Policy", contentSecurityPolicy);
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader("Referrer-Policy", "no-referrer");
        chain.doFilter(request, response);
    }
}
