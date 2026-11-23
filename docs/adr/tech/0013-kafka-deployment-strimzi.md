# Deploy Kafka with the Strimzi operator 1.3.1 as a single dual-role node

Status: accepted 2026-11-23. Source proposition: P-014 (C-014).

## Decision Drivers

- Kafka is stateful and its storage and upgrade path are hard to change once data exists.
- One operator on one single-node cluster.
- Kafka must be pinned to a version the deployment method supports.

## Considered Options

- **Strimzi operator 1.3.1 (chosen).** Apache 2.0.
  - Pros: configuration, rolling changes and certificates through custom resources; supports Kafka 4.2.0 to 4.3.2 and Kubernetes 1.32 to 1.37; a single-node example exists.
  - Cons: an operator pod to run and CRDs to track (from 1.0 only the `v1` API is supported); Kafka 4.4.0 support is not released yet, so Kafka stays at 4.3.2.
- **Plain StatefulSet with the official `apache/kafka` image.** Pros: always current, no operator memory. Cons: quorum formatting, storage and rolling restarts are hand-written. It scored 1 point behind Strimzi out of 60, effectively a tie decided by the weight on operational simplicity.
- **Bitnami Kafka Helm chart.** Pros: none that survive. Cons: the images are gone from Docker Hub; the frozen `bitnamilegacy` copy is Kafka 4.0.0 with no patches. Confluent for Kubernetes was not researched.

## Consequences

- One `KafkaNodePool` with the controller and broker roles, and replication factors of 1 everywhere including the internal topics.
- Unwind trigger: the operator's memory or a CRD version break outweighs its benefit, or Kafka 4.4 is wanted before Strimzi supports it: move to the plain StatefulSet.
- Exit cost: topics and data live on the volume and are untouched by the move; the operator's custom resources are replaced by hand-written manifests. Estimated a day or two.

Sources:
- https://strimzi.io/downloads/ — fetched 2026-11-23 (primary-docs).
- https://github.com/strimzi/strimzi-kafka-operator/releases/tag/1.3.1 — fetched 2026-11-23 (primary-docs).
- https://github.com/strimzi/strimzi-kafka-operator/blob/HEAD/CHANGELOG.md — fetched 2026-11-23 (primary-docs).
- https://prepare.sh/articles/kafka-on-kubernetes-helm-strimzi — fetched 2026-11-23 (independent).
