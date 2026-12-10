# Test the three boundary contracts with provider-driven artifacts held in the repository

Status: accepted 2026-11-23, amended 2026-12-09 and 2026-12-10. Source proposition: P-029 (C-029).

TEST-LAYER: boundary

## Decision Drivers

- Three `[boundary-spanning]` contracts: browser and server, the event schemas, summary tables and server.
- One author owns both sides of each contract.
- Mocking across a boundary is never the silent default.

## Considered Options

- **Provider-driven artifacts in the repository (chosen):** an OpenAPI document for the REST surface, JSON Schema files for the push-stream messages, model contracts on the summary tables, and a JDBC test against a real PostgreSQL, all checked on both sides.
  - Pros: one source of truth per contract; no broker or coordination for one author; works for a TypeScript client and a JVM server.
  - Cons: schema-valid is weaker than compatible, so an incompatible change that stays schema-valid is not caught by schema checks alone; the model-contract part rests on dbt's contract feature, whose docs were not fetched.
- **Pact, consumer-driven, including message pacts.** Pros: catches real consumer breakage, polyglot, message pacts for events. Cons: pact files or a broker to coordinate, overhead for one author.
- **Spring Cloud Contract.** Pros: natural for a JVM-only Spring stack. Cons: contracts are written by hand outside the code; non-JVM clients need an external stub runner.
- **Mocks on both sides only.** Pros: cheapest. Cons: disqualified, it never touches the real other side.

## Consequences

- Each boundary also gets one test against the real other side running in the local cluster, not a mock.
- 2026-12-09, amended in place (user's answer of 2026-12-08 at the plan 04.1-01 checkpoint, which added this ADR to the amendment of ADR-tech-0012; see its note of the same date): the real other side runs in the nonprod cluster on netcup-hsl, which the tests reach through an SSH tunnel with `cluster.fish run --`. A boundary test is still against the real other side and never a mock.
- 2026-12-10, amended in place (user: "testing internals of a system from e2e test is a bad practice, we should remove these tests from e2e / internals should be tested by a service"; engineering preference EP-16): the event schemas are no longer tested from the browser suite by reading the topics. Each service that writes or reads a topic tests its side against a real Kafka and Schema Registry, in its own tests, which CI runs through `gate.fish --full`. The cost: in such a test the other side is the test itself, so the real producer and the real consumer meet only in the browser cases that publish a scenario and see it on the page. The boundary between the browser and `console-server` is unchanged.
- Unwind trigger: a second, independently built consumer of a boundary appears: add Pact for that boundary.
- Exit cost: the artifacts are standard formats (OpenAPI, JSON Schema, SQL contracts) and stay useful under any other tool. Estimated hours.

Sources:
- https://docs.pact.io/getting_started/comparisons — fetched 2026-11-23 (primary-docs).
- https://stevekinney.com/courses/enterprise-ui/api-contract-testing — fetched 2026-11-23 (independent).
- https://qaskills.sh/blog/pact-contract-testing-guide-2026 — fetched 2026-11-23 (independent).
- https://stresseur.com/blog/openapi-spec-to-contract-tests — fetched 2026-11-23 (independent).
