package dev.transitfeed.console.adapter.inbound.web;

import dev.transitfeed.console.config.records.HistorySettingsRecord;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.concurrent.Semaphore;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Bounds the heap that past moments hold: at most the configured number are answered at a time and
 * the rest are refused. A filter, because an answer's Vehicles stay on the heap until its body is
 * written, which is after the controller returns.
 */
public class HistoryMomentsLimitFilter extends OncePerRequestFilter {

    private final Semaphore places;
    private final String retryAfterSeconds;

    public HistoryMomentsLimitFilter(HistorySettingsRecord history) {
        this.places = new Semaphore(history.maxMomentsInFlight());
        this.retryAfterSeconds = Long.toString(history.retryAfter().toSeconds());
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (!places.tryAcquire()) {
            response.setStatus(HttpStatus.SERVICE_UNAVAILABLE.value());
            response.setHeader(HttpHeaders.RETRY_AFTER, retryAfterSeconds);
            return;
        }
        try {
            chain.doFilter(request, response);
        } finally {
            places.release();
        }
    }
}
