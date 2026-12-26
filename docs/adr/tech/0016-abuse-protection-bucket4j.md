# Rate-limit the public Drill endpoints with Bucket4j in an own servlet filter

Status: accepted 2026-11-23, amended 2026-12-14: the Bucket4j filter is not built, and the [amendment](#amendment-2026-12-14-the-limits-are-traefik-middlewares) is what is in force. Source proposition: P-023 (C-023).

ASVS: V8 Authorization, L2 (carried from HIGH-LEVEL-ARCHITECTURE.md Trust).

## Decision Drivers

- Any visitor can reach the Drill buttons; the Drill lane's isolation (ADR 0004 in `docs/adr/domain/`) depends on the number of injected faults staying bounded.
- A single gateway instance; per-client limits are needed.
- Spring Boot 4.2.0 (ADR 0009).

## Considered Options

- **Bucket4j 8.21.0 token bucket in an own servlet filter (chosen).**
  - Pros: per-key buckets and several limits per bucket; in-memory is enough for one instance, with Redis or JDBC backends when replicas multiply; Apache 2.0.
  - Cons: the community `bucket4j-spring-boot-starter` only had a `0.20.0-RC1` pre-release for the Boot 4.1 line when checked on 2026-10-05, so the filter is hand-written; per-IP limiting is best-effort behind a proxy.
- **Resilience4j `RateLimiter`.** Pros: in-process, fully maintained. Cons: it protects outbound calls and has no per-client keys.
- **Ingress-level limits.** Pros: stops traffic at the edge. Cons: no ingress controller is chosen (C-042); the Kubernetes project says the Ingress API is frozen and recommends Gateway; ingress-nginx's own status was not verified.
- **Spring Cloud Gateway `RequestRateLimiter`.** Pros: per-key, shared state. Cons: needs a gateway in front of the service.

## Consequences

- The filter keys on client address from the proxy's forwarded header, with a global ceiling on injected faults per minute.
- ASVS-compliance: partial. Rate limiting bounds abuse of an endpoint but is not authorization; not verified against the V8 requirement text.
- Unwind trigger: a second gateway replica is run: move the bucket store to a shared backend.
- Exit cost: the filter is a few classes behind one interface; replacing the library changes those classes only. Estimated hours.

## Amendment 2026-12-14: the limits are Traefik middlewares

The platform has no state-changing endpoint: the Drills were descoped on 2026-11-27, and `console-server` serves two `GET` endpoints and the console's files. Abuse protection for the public nonprod URL, which has no password (D-09), is Traefik's `rateLimit` and `inFlightReq` middlewares (D-15), in [`middleware.yaml`](../../../deploy/stacks/front/middleware.yaml). The Bucket4j filter is not built.

| Limit | In force | Counted per | Past it |
| --- | --- | --- | --- |
| Request rate (`visitor-rate`) | 10 a second, burst 40 | address and route: there are three routes, the stream, a past moment and everything else | 429 |
| Streams of one visitor (`visitor-streams`) | 4 | address, on the stream route | 429 |
| Streams in total (`total-streams`) | 50 | a header with one constant value, on the stream route | 429 |
| Past moments of one visitor (`visitor-moments`, since 2026-12-25) | 1 | address, on the past-moment route | 429 |
| Time for one past moment (`respondingTimeouts.writeTimeout`, since 2026-12-25) | 60 s | request, on the past-moment route | 504 before the answer starts, then a closed connection |

The numbers were chosen as assumptions (05-RESEARCH.md, Pattern 6) and checked through the public URL on 2026-12-14 (plan 05-18's SUMMARY): each limit rejected, one address at its limit left another served, and the console's page-load tests met no 429. No number was changed.

- The two past-moment limits are not among the numbers checked on 2026-12-14. The limit of 1 keeps any three addresses or fewer from taking every one of `console-server`'s 4 places for past moments, which bound its heap and are not a limit per visitor ([ADR-tech-0023](0023-history-read-path.md), "Capacity").
- Those 4 places are held by a servlet filter in `console-server`, `HistoryMomentsLimitFilter`, the one exception to "limits are middlewares": an answer's Vehicles stay on the heap until its body is written, which is after the controller returns, and no middleware sees that memory freed. It also gives up a body not read within its write deadline. It refuses by the number being written, never by who asks or how often.
- The total is keyed by `X-Stream-Cap: all`, which the `total-streams-key` middleware sets over whatever the client sent. Without a named key `inFlightReq` groups by the `Host` header, port included, so a client could open a fresh total by writing another port.
- The route without the stream caps refuses a path with `;`, because `console-server` ignores `;...` in a path and such a spelling would reach the stream past both caps. The gate step `exposed-services` holds that.
- Since 2026-12-25 it also refuses `%3A`: the stream's path holds a `:`, which `console-server` reads from `%3A` while Traefik 3.8.2 matches no `Path` with it (measured with the pinned image on 2026-12-25). The same gate step holds that the rule refuses it, and `HistoryMomentsLimitFilterTest` that `console-server` counts `%3A` against the lookup's limit; no test holds what Traefik matches, which only the running proxy shows. The stream route names two paths for one release, `/api/v1/vehiclePositions:stream` and the released one, in one rule, so both count against one set of caps.
- The per-visitor keys are the connection's address, which is the visitor's only because the server's front proxy sends the PROXY protocol (`deploy/server/front-proxy/routes.yaml`; since 2026-12-18 it does what the k3d serverlb's template of D-16 did). Behind a forwarder that sends none every visitor has one address, and a client can write its own.
- Addresses behind one NAT share their limits. Thirteen addresses can hold all 50 streams, and every other visitor then gets 429 on the stream.
- ASVS-compliance: partial. Rate limiting bounds abuse of an endpoint but is not authorization; not verified against the V8 requirement text.
- Not measured: bytes per viewer, and whether the stream counts survive a reload of Traefik's routes while streams are open.
- Unwind trigger: `console-server` gets a state-changing endpoint, or a second Traefik replica is run (each replica counts on its own).
- Exit cost: the middlewares and their use in `ingressroute.yaml`. Estimated hours.

Sources:
- https://www.irurueta.com/backend/resilience/resilience4j-vs-bucket4j.html — fetched 2026-11-23 (independent; says it was AI-assisted, verified 2026-10-05).
- https://stevenpg.com/posts/rate-limiting-spring-boot-bucket4j-redis/ — fetched 2026-11-23 (independent).
- https://resilience4j.readme.io/docs/ratelimiter — fetched 2026-11-23 (primary-docs).
- https://kubernetes.io/docs/concepts/services-networking/ingress-controllers/ — fetched 2026-11-23 (primary-docs).
