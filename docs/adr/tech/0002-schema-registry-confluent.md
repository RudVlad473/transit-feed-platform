# Use Avro with the Confluent Schema Registry (community, self-managed)

Status: accepted 2026-11-23 (user chose it at the walkthrough). Source proposition: P-002 (C-002).

## Decision Drivers

- `[boundary-spanning]` contract between ingest (Python) and every consumer (Java and Python); compatibility must be checked before registration and in CI.
- Drills 1 and 2 need the registry to accept a compatible change and reject a breaking one by default.
- One host of about 8 GB: no extra database if avoidable.
- No licence requirement is stated in the input documents, so licence is a note, not a weight.

## Considered Options

- **Confluent Schema Registry, community, self-managed (chosen).**
  - Pros: the reference implementation; compatibility is enforced by default (BACKWARD); stores schemas in a Kafka topic, so no extra database; its client serializers are Apache 2.0.
  - Cons: the server is under the Confluent Community License, which is source-available, not OSI open source, and forbids only offering a competing hosted service; its memory is unmeasured.
- **Karapace 6.2.4.**
  - Pros: Apache 2.0; Confluent-wire-compatible; Python and likely lighter.
  - Cons: its built-in backup tool was removed in 6.0.0; not on PyPI (container image or source); normalisation and error messages may not match Confluent exactly; behaviour on drills 1 and 2 is unproven.
- **Apicurio Registry 3.3.3.**
  - Pros: Apache 2.0, CNCF Sandbox; Confluent API v7 and v8 compatibility layer.
  - Cons: enforces compatibility only once a rule is configured; needs PostgreSQL or Kafka storage plus the Quarkus runtime; some Confluent features are not supported through its API.

## Consequences

- Subjects are named per topic, and the Drill lane uses its own subject so the live subject's compatibility history stays clean.
- Compatibility mode is set explicitly per subject, with a check in CI.
- Unwind trigger: measured registry memory exceeds the budget, or a licence concern arises: move to Karapace, which keeps the same wire format and schema ids.
- Exit cost: schema ids are embedded in every message, so a migration must preserve them (Karapace has an import mode that registers schemas with their original ids). Estimated days.

Sources:
- https://revisit.tech/blog/schema-registries-in-2026-revisit-confluent-schema-registry-apicurio-registry-and-karapace-before-you-ship-another-event-schema/ — fetched 2026-11-23 (independent).
- https://github.com/confluentinc/schema-registry/ — fetched 2026-11-23 (primary-docs, licence text).
- https://www.apicur.io/registry/apicurio-vs-confluent-schema-registry/ — fetched 2026-11-23 (vendor).
