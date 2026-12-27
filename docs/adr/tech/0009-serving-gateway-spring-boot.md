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
- 2026-11-29: a trail should be visible when the page loads, so console-server reads `hfp.vehicle-position.v1` at startup from a timestamp (the backlog window before now, found by `offsetsForTimes`, with no consumer group) and fills a buffer of recent points bounded by time, by points per vehicle and by silence (a vehicle silent for a whole window is dropped). Those history records are not sent as live events. Each new connection first receives one `vehicle-backlog` event, a snapshot of the buffer, and then the live events. The snapshot is held outside the subscriber's drop-oldest queue, so a burst of live events cannot discard it. The snapshot and the subscriber's registration are one step under a lock that publishing also takes, so no live event of a vehicle precedes that vehicle's backlog points and none is lost between them. A restart refills the buffer, and a browser that connects during the refill receives a partial backlog. The cost is one frame per connection, counted against the send timeout and the heap: the spacing between kept points is therefore a property (`platform.backlog.min-point-spacing`) whose default comes from a measured frame (the "Backlog spacing" entry below); and every connection holds a copy of the snapshot until its backlog is sent, so `platform.backlog.max-held-points` bounds the total, and a connection that would pass it is refused with 503 as one past `max-emitters` is.
- Backlog spacing, measured 2026-11-29 on the live stream (418 vehicles, about 615 reports per second): kept at every report the frame had 78,202 points and 2,847,346 bytes, and at 3 s it has 18,998 points and 714,508 bytes (computed offline from the capture). A client at 1 Mbit/s takes about 1.25 MB in `stream.send-timeout` (10 s), which 3 s keeps the frame under even at the 810 reports per second that was assumed for the daytime; 2 s (975,397 bytes) would not. The spacing stays far below `project.toml` trail `max_gap_seconds` (10), so the client does not break a trail at it, and the first tick moves the playhead forward by up to the spacing once. The backlog window and point cap are lower-bounded by `project.toml` [trail] `seconds` and `max_points`: the client trims to those itself, and the server does not parse TOML.
- 2026-12-24: the buffer keeps points for `platform.backlog.retention` (270 s, ADR-tech-0023), so it can also answer the picture at a moment the history tables do not hold yet. The startup replay starts that far before now, a vehicle is dropped after a whole retention of silence, and the backlog frame still holds the last window (`platform.backlog.window`, 180 s).
- Fan-out: `publish`, `remember` and `subscribe` take one lock, so a report is either in a subscriber's snapshot or enqueued behind it, never neither and never before it. Each subscriber's bounded queue drops its oldest item when full (a position is superseded by the next one), and at most one drain runs for it. Drains run on virtual threads and a semaphore holds the sends in flight at `send-pool-size`. A send that exceeds `send-timeout` gives its permit back and closes that client's stream, so one client that never reads cannot delay another. The cap on subscribers is released only when the connection has really ended.
- The broadcaster's executors are not beans: a bean of type `Executor` would make Spring Boot drop its application task executor, which Spring MVC looks up by name.
- 2026-12-27: the gateway no longer serves the console's page; Vercel does (ADR-tech-0030). It stays the server's only public surface, answers the page's origin under `/api/`, redirects `/` to the page and serves no file. Its Content-Security-Policy admits nothing.
- ASVS-compliance: partial; Spring Security 7.2 supplies the framework, there are no accounts, and abuse protection is ADR 0016; not verified against the V8 requirement text.
- Unwind trigger: browser connections exceed a few thousand or slow clients stall sends in the capacity spike: move the push path to WebFlux.
- Exit cost: the SSE message contracts (ADR 0017; the position event and the backlog event) are transport-level and stay the same; the controller and push code would be rewritten. Estimated days.

Sources:
- https://spring.io/blog/2026/11/19/spring-boot-4-2-0-available-now/ — fetched 2026-11-23 (primary-docs).
- https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.2-Release-Notes — fetched 2026-11-23 (primary-docs).
- https://spring.io/blog/2025/11/20/spring-boot-4-0-0-available-now/ — fetched 2026-11-23 (primary-docs).
- https://tools-hut.com/articles/streaming-performance-virtual-threads-webflux.html — fetched 2026-11-23 (independent).
- https://meirong.dev/posts/spring-mvc-sse-tomcat-jetty-webflux/ — fetched 2026-11-23 (independent, one author's load test).
