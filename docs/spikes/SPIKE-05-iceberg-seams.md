<!-- markdownlint-disable MD013 -->
<!-- No markdownlint config exists; the repository's documents keep one paragraph per line. -->

# Spike SPIKE-05: the Iceberg seams

Started 2026-12-14. Requirement SPIKE-05 (phase 5), spike C-021 of `docs/stack/SPIKES.md`. Open: the decision rules are not written and nothing has been measured under load; plan 05-09 writes the rules first and then runs.

## Question

Do the pinned PySpark 4.1.3 and Iceberg 1.12.0 commit through SeaweedFS's built-in Iceberg REST catalog under nonprod's load, does DuckDB's `iceberg` extension read the result, and what memory does each process take on the host? The result decides the built-in catalog against Lakekeeper (ADR-tech-0005).

SPIKE-05's other question, whether DuckDB reads the Parquet timetable of ADR-tech-0015 from the object store, went with MART-01, which is descoped.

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
