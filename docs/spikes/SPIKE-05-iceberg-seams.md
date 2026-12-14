<!-- markdownlint-disable MD013 -->
<!-- No markdownlint config exists; the repository's documents keep one paragraph per line. -->

# Spike SPIKE-05: the Iceberg seams

Started 2026-12-14. Requirement SPIKE-05 (phase 5), spike C-021 of `docs/stack/SPIKES.md`. Open: the decision rules below are fixed, and nothing has been measured under load.

## Question

Do the pinned PySpark 4.1.3 and Iceberg 1.12.0 commit through SeaweedFS's built-in Iceberg REST catalog under nonprod's load, does DuckDB's `iceberg` extension read the result, and what memory does each process take on the host? The result decides the built-in catalog against Lakekeeper (ADR-tech-0005).

SPIKE-05's other question, whether DuckDB reads the Parquet timetable of ADR-tech-0015 from the object store, went with MART-01, which is descoped.

## Decision rules

Written on 2026-12-14, before the measured run. Every number here is this plan's choice (05-RESEARCH.md proposed most of them without a measurement behind them), and none is moved after a reading is seen.

The idle reading comes first: the node container and each pod, with the archive queries deployed and caught up and no replay running. The load is then 1,200 reports a second through the ingest's own code, with 20 stop events a second.

| # | Rule | Met when | If missed |
| --- | --- | --- | --- |
| 1 | Commits through the built-in catalog, streaming for 30 minutes with one hard kill | No archive query or upkeep procedure fails on a commit; in each table rows equal distinct `(kafka_topic_id, kafka_partition, kafka_offset)`, and no offset is missing between the first and the last archived of a partition | Lakekeeper is tried |
| 2 | SeaweedFS memory during load and upkeep | The pod's `memory.peak` is at most 512 MiB, with no OOM kill and no restart | Lakekeeper |
| 3 | Processor memory with three queries | A limit of at most 3 GiB leaves at least 300 MiB above the pod's largest `memory.peak`, with no OOM kill | The user decides |
| 4 | Live path latency | p95 of (append time on the Clean topic minus `ingest_time`) is at most 5.5 s, and the live query's backlog does not grow | The user decides, after a second run with FAIR pools |
| 5 | Catch-up after the processor is stopped for 10 minutes | Both archive queries are caught up within 10 minutes of the new process's start, and rule 4's p95 holds meanwhile | The user decides, after a second run with FAIR pools |
| 6 | Node memory with the upkeep job beside the pipeline | The node container's largest working set is at most 90% of its cap (5,798,205,849 bytes of 6 GiB), with no new OOM kill in the node | The cap is 8 GiB (D-04) |
| 7 | DuckDB reads what Spark wrote | For each table DuckDB's set of `(kafka_topic_id, kafka_partition, kafka_offset)` equals Spark's, compared as sets | The user decides |

What the words mean:

- Working set is `memory.current` minus `inactive_file`, as the kubelet counts it, sampled from the cgroup on the server every 5 s. `memory.peak` also counts page cache. The node's `memory.peak` already stood at its 6 GiB cap before any spike code was deployed, so rule 6 reads the working set.
- A pod cannot exceed its own limit, so rule 2's `memory.peak` cannot pass SeaweedFS's 512 MiB limit; the OOM kill and restart counts are what can fail it. The largest working set is recorded beside it.
- Rule 3: the processor runs the spike with a temporary limit of 3 GiB, so that the run reads what it takes and not what the 2 GiB limit allows. The limit the record then chooses is the smallest multiple of 256 MiB, 2 GiB or more, that leaves the 300 MiB.
- Rules 4 and 5, latency windows: the steady window is from 2 minutes after the replay starts to the kill, and from 5 minutes after the kill to minute 30. The minutes after the kill and the catch-up are reported on their own. The catch-up window is from 1 minute to 10 minutes after the new process logs `processor_started`.
- Rule 4, backlog: the offsets waiting when a live batch is planned (the batch's `latestOffset` minus its `startOffset`). It does not grow when the median of the last 5 minutes of the run's first 30 is at most 2,400 reports (2 s of input, as SPIKE-06) above the median of the first 5 minutes.
- Rule 5, caught up: an archive batch ends within 144,000 offsets (2 minutes of input) of the topic's end as that batch read it.
- Rule 6 is judged with the replay's own publisher pod running, which production will not have; its working set is recorded beside the reading.
- The queries start with Spark's default scheduling. FAIR pools are tried only when rule 4 or 5 misses; when both hold, the record decides for no pools.
- The archive runs with `maxOffsetsPerTrigger` 500,000 and a 1-minute trigger. The upkeep pod runs with 1 GiB requested and a 1.5 GiB limit.

## Storage on nonprod

Read on 2026-12-14, before any table was written, so this shows that the store is there and closed, not that it answers the question above.

- Image: `chrislusf/seaweedfs:4.57@sha256:ac75168c58bd25cb9a01ae7e41647373c53a20894ed5696f3aa2d17f12a29e6f` (`deploy/base/seaweedfs/`, the pod's `imageID` holds the same digest).
- Arguments: `server -dir=/data -filer -s3 -s3.port.iceberg=8181 -s3.port.lance=0 -ip=127.0.0.1 -ip.bind=127.0.0.1 -s3.ip.bind=0.0.0.0 -master.volumeSizeLimitMB=1024 -volume.max=0`.
- Pod: uid 10001, read-only root filesystem, the claim `seaweedfs-data` (20Gi asked, not enforced by local-path) at `/data`, an emptyDir at `/tmp`, memory 256Mi requested and 512Mi limit. 0 restarts at the reading.
- Keys: the Secret `seaweedfs-credentials`, made by the first deploy and unchanged by the second (same UID and resourceVersion).
- Table bucket: the first deploy created `history`; the second printed "the table bucket history exists" and created nothing; `s3tables.bucket -list -account 000000000000` shows `history` once.
- DuckDB 1.5.6 on the developer's machine, through a port-forward of 8181 and 8333, attached `s3://history` with the keys of the Secret and ran `SHOW ALL TABLES` (no tables): exit 0. The same statements with a wrong secret exited 1 with `Unauthorized_401`, and an unsigned `GET` answered 403 on both ports.

### Port check

TCP connects from the Mosquitto pod at 14:05 UTC, to the Service name for 8333 and 8181 and to the pod's address for the rest. The last column was read with the NetworkPolicy deleted for a few seconds and then applied again.

| Port | What listens | With the NetworkPolicy | Without it |
| --- | --- | --- | --- |
| 8333 | S3 | open | not probed |
| 8181 | Iceberg REST catalog | open | not probed |
| 9333 | master | not open | not open |
| 8888 | filer | not open | not open |
| 8080 | volume server | not open | not open |
| 18888 | filer gRPC | not open | not open |
| 19333 | master gRPC | not open | not probed |
| 18080 | volume server gRPC | not open | not probed |
| 18333 | S3 gateway gRPC | not open | **open** |

The bind flags keep every port but three on loopback. The third, 18333, follows `-s3.ip.bind` and SeaweedFS 4.57 has no flag of its own for it, so `deploy/base/seaweedfs/networkpolicy.yaml` admits 8333 and 8181 only. Its admin calls also refuse a remote caller while no signing key is set (`messaging_pb.SeaweedS3IamCache` `ListPolicies` and `PutIdentity`, and `LifecycleReady`, answered gRPC status 16); that was read in a local container of the same digest, not on nonprod.

### Restarts

The table bucket `history` was there after both, read with `s3tables.bucket -list`.

- `kubectl rollout restart` (the `Recreate` strategy, what a deploy with a changed pod does): rolled out in 23 s, 0 restarts.
- `kubectl delete pod`: the new pod started while the old one was still stopping, failed twice with `filer store open dir /data/filerldb2/00: resource temporarily unavailable` (exit 255) and was ready on the third start, about 30 s after the delete. `Recreate` does not govern a deleted pod, and local-path lets both mount the claim. A test that kills the store should expect this.

### Idle memory

Read at 14:06:13 UTC, 6 minutes after the pod started, with the bucket empty (`/data` 228 KiB), after two deploys and one DuckDB attach.

| Measure | Bytes | Source |
| --- | --- | --- |
| Working set | 182,546,432 (174 MiB) | kubelet stats summary |
| Resident set | 70,234,112 (67 MiB) | kubelet stats summary |
| `memory.peak` | 215,613,440 (206 MiB) | the pod's cgroup, which also held the deploys' `weed shell` runs |

The node's working set at 14:06:23 UTC was 5,012,307,968 bytes (4.67 GiB) of its 6 GiB cap. It is one reading of each, not a range.

## Commit seam

Run on 2026-12-14 at 14:38 UTC: one batch commit through nonprod's catalog, from the built processor image on the developer's machine, read back by DuckDB. It answers only whether the two clients agree through this catalog. It is not the streaming write, not from the processor's pod and not under load.

- Image: `refinement-processor:dev`, id `sha256:1932568dce8a6c527f3bb37a53fceb3f810180bc0fd21beece026e727ee23098` (PySpark 4.1.3, `iceberg-spark-runtime-4.1_2.13` and `iceberg-aws-bundle` 1.12.0).
- Run with `docker run --network host` through `kubectl port-forward` of `svc/seaweedfs` (8181, 8333): `CATALOG_URI=http://127.0.0.1:8181`, `S3_ENDPOINT=http://127.0.0.1:8333`, the two keys of the Secret passed through from the one command's environment, and dummy Kafka and registry addresses, which the snippet never uses. The whole run went through `mise run nonprod:run`.
- The snippet, on the container's standard input, once with `create` and once with `insert`. It is the spike's, not repository code.

```python
import sys

from refinement_processor.adapters.spark_session import create_session
from refinement_processor.settings import Settings

spark = create_session(Settings())
if sys.argv[1] == "create":
    spark.sql("CREATE NAMESPACE lake.spike")
    spark.sql("CREATE TABLE lake.spike.seam (n INT) USING iceberg")
else:
    spark.sql("INSERT INTO lake.spike.seam VALUES (1)")
print("spark count:", spark.sql("SELECT count(*) FROM lake.spike.seam").collect()[0][0])
spark.stop()
```

DuckDB 1.5.6 read it after each step, with a catalog secret and an S3 secret (path style, no TLS) and `ATTACH 's3://history' AS lake (TYPE iceberg, ...)`, then `SELECT count(*) FROM lake.spike.seam`.

| Step | Spark count | DuckDB count | Spark seconds | DuckDB seconds |
| --- | --- | --- | --- | --- |
| Namespace and table created | 0 | 0 | 13.5 | 0.5 |
| One row inserted | 1 | 1 | 14.7 | 0.8 |

The seconds are wall-clock of each whole command (container and JVM start included for Spark), one reading each, over a port-forward to another machine, so they say nothing about commit latency in the cluster. The table `lake.spike.seam` is left in the bucket.

### Where the keys go

The session sets no key as a Spark option. PySpark puts every option on the JVM's command line, which any process can read: the first form of the session, which passed the four key options of the research probe, held the secret and the key id there twice each (counted with marker values). The AWS SDK in the JVM now reads `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` from the environment, for both the catalog's SigV4 and `S3FileIO`. With the real keys, the 72 arguments of the JVM in this run held neither value.

The table above is this form of the session. Before it ran, the table and namespace of an earlier run with the key options were dropped with `DROP TABLE ... PURGE` and `DROP NAMESPACE`, which the catalog also accepted.
