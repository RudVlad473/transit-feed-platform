# Rate-limit the public Drill endpoints with Bucket4j in an own servlet filter

Status: accepted 2026-11-23. Source proposition: P-023 (C-023).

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

Sources:
- https://www.irurueta.com/backend/resilience/resilience4j-vs-bucket4j.html — fetched 2026-11-23 (independent; says it was AI-assisted, verified 2026-10-05).
- https://stevenpg.com/posts/rate-limiting-spring-boot-bucket4j-redis/ — fetched 2026-11-23 (independent).
- https://resilience4j.readme.io/docs/ratelimiter — fetched 2026-11-23 (primary-docs).
- https://kubernetes.io/docs/concepts/services-networking/ingress-controllers/ — fetched 2026-11-23 (primary-docs).
