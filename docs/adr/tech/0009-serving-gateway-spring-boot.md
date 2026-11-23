# Use Spring Boot 4.2.0 (MVC with SseEmitter) as the serving gateway

Status: accepted 2026-11-23. Source proposition: P-010 (C-010).

ASVS: V8 Authorization, L2 (carried from HIGH-LEVEL-ARCHITECTURE.md Trust: an internet-facing console with state-changing endpoints and no accounts).

## Decision Drivers

- The only public surface: the live view and the Drill buttons; `[boundary-spanning]` browser contract.
- At most a few hundred browser connections.
- Spring Boot is the author's chosen gateway.

## Considered Options

- **Spring Boot 4.2.0, MVC with `SseEmitter` on virtual threads (chosen).**
  - Pros: released 2026-11-19; Java 17 baseline with first-class Java 25; an idle SSE connection holds no request thread; blocking JDBC reads fit MVC.
  - Cons: `send()` blocks until the socket write completes, so one slow client can stall a shared sending loop; its dependency management pulls Kafka 4.4.0 clients, which differ from the broker pin.
- **Spring WebFlux.** Pros: event-loop writes and backpressure, a stated 10,000-plus connections in one load test. Cons: blocking JDBC must be isolated; a rewrite of the push path; the scale is not needed.

## Consequences

- Sending uses a bounded pool, heartbeats, and a drop policy for slow clients; sends to one emitter are serialised.
- The Kafka client version is pinned to the broker version in the gateway's build.
- ASVS-compliance: partial; Spring Security 7.2 supplies the framework, there are no accounts, and abuse protection is ADR 0016; not verified against the V8 requirement text.
- Unwind trigger: browser connections exceed a few thousand or slow clients stall sends in the capacity spike: move the push path to WebFlux.
- Exit cost: the SSE message contract (ADR 0017) is transport-level and stays the same; the controller and push code would be rewritten. Estimated days.

Sources:
- https://spring.io/blog/2026/11/19/spring-boot-4-2-0-available-now/ — fetched 2026-11-23 (primary-docs).
- https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.2-Release-Notes — fetched 2026-11-23 (primary-docs).
- https://spring.io/blog/2025/11/20/spring-boot-4-0-0-available-now/ — fetched 2026-11-23 (primary-docs).
- https://tools-hut.com/articles/streaming-performance-virtual-threads-webflux.html — fetched 2026-11-23 (independent).
- https://meirong.dev/posts/spring-mvc-sse-tomcat-jetty-webflux/ — fetched 2026-11-23 (independent, one author's load test).
