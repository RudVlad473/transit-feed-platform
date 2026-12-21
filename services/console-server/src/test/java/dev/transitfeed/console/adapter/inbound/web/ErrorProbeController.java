package dev.transitfeed.console.adapter.inbound.web;

import org.springframework.boot.test.context.TestComponent;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * An endpoint that always fails, for reading what the server answers on an unhandled error.
 * {@code @TestComponent} keeps it out of component scanning, so only a test that imports it gets it.
 */
@TestComponent
@RestController
class ErrorProbeController {

    @GetMapping("/test-support/boom")
    String boom() {
        throw new IllegalStateException("secret-detail");
    }
}
