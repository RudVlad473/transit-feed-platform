"""check_image_digests.py exits 1 on an undigested image, 2 on an empty scan, 0 when clean."""

from pathlib import Path

import pytest
from check_harness import DIGEST, RunCheck, WriteTree

SCRIPT = "check_image_digests.py"
PINNED = f"ubuntu@{DIGEST}"

POD_WITH_IMAGE = """\
apiVersion: v1
kind: Pod
spec:
  containers:
    - name: app
      image: {image}
{extra}"""


def first_party_pod(name: str, policy_line: str) -> str:
    return POD_WITH_IMAGE.format(image=f"{name}:dev", extra=policy_line)


@pytest.mark.parametrize(
    "dockerfile",
    [
        "FROM ubuntu:24.04\n",
        "FROM ubuntu\n",
        f"FROM ubuntu@sha256:{'a' * 63}\n",
        f"FROM ubuntu@sha256:{'a' * 65}\n",
        f"FROM ubuntu@sha256:{'A' * 64}\n",
        "FROM builder\n",
        "FROM ${BASE_IMAGE}\n",
        "FROM --platform=linux/amd64 ubuntu:24.04 AS base\n",
        f"FROM ubuntu@{DIGEST} AS base\nFROM base AS x\nFROM later\nFROM later AS later\n",
    ],
)
def test_dockerfile_from_without_valid_digest_fails(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, dockerfile: str
) -> None:
    write_tree(tmp_path, {"svc/Dockerfile": dockerfile})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1, result.stdout
    assert "svc/Dockerfile:" in result.stdout


def test_dockerfile_violation_names_the_line_and_the_reason(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(tmp_path, {"Dockerfile": f"# base\nFROM {PINNED}\nFROM alpine:3.20\n"})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1
    assert "Dockerfile:3: alpine:3.20 has no @sha256 digest" in result.stdout
    assert "Dockerfile:2" not in result.stdout


def test_dockerfile_with_digests_scratch_and_stage_alias_passes(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    dockerfile = (
        f"FROM --platform=linux/amd64 eclipse-temurin:25-jdk@{DIGEST} AS build\n"
        "RUN true\n"
        f"FROM scratch AS empty\n"
        f"FROM ubuntu:24.04@{DIGEST}\n"
        "COPY --from=build /a /a\n"
        "FROM build\n"
    )
    write_tree(
        tmp_path, {"svc/Dockerfile.prod": dockerfile, "web/app.Dockerfile": f"FROM {PINNED}\n"}
    )

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout
    assert "checked 5 references" in result.stdout


@pytest.mark.parametrize(
    "manifest",
    [
        POD_WITH_IMAGE.format(image="nginx:1.27", extra=""),
        POD_WITH_IMAGE.format(image="nginx", extra=""),
        # only the three first-party names are exempt, and only with imagePullPolicy Never
        POD_WITH_IMAGE.format(image="postgres:18", extra="      imagePullPolicy: Never\n"),
        POD_WITH_IMAGE.format(image="live-processor:dev", extra="      imagePullPolicy: Never\n"),
        POD_WITH_IMAGE.format(image="console-server:dev", extra="      imagePullPolicy: Always\n"),
        POD_WITH_IMAGE.format(image="console-client:dev", extra=""),
        POD_WITH_IMAGE.format(
            image="hfp-feed-ingest-extra:dev", extra="      imagePullPolicy: Never\n"
        ),
    ],
)
def test_yaml_image_without_digest_fails(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, manifest: str
) -> None:
    write_tree(tmp_path, {"deploy/pod.yaml": manifest})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1, result.stdout
    assert "deploy/pod.yaml:6:" in result.stdout


@pytest.mark.parametrize(
    "name",
    ["hfp-feed-ingest", "console-server", "console-client", "mosquitto", "refinement-processor"],
)
def test_first_party_image_with_pull_policy_never_passes(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, name: str
) -> None:
    write_tree(
        tmp_path, {"deploy/pod.yml": first_party_pod(name, "      imagePullPolicy: Never\n")}
    )

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout
    assert "checked 1 references" in result.stdout


def skaffold_config(*images: str) -> str:
    artifacts = "".join(f"    - image: {image}\n" for image in images)
    return f"apiVersion: skaffold/v4beta14\nkind: Config\nbuild:\n  artifacts:\n{artifacts}"


def test_first_party_skaffold_artifacts_on_the_loopback_registry_pass(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    config = skaffold_config(
        "localhost:5111/hfp-feed-ingest",
        "localhost:5111/console-server",
        "localhost:5111/console-client",
        "localhost:5111/mosquitto",
        "localhost:5111/refinement-processor",
    )
    write_tree(tmp_path, {"skaffold.yaml": config})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout
    assert "checked 5 references" in result.stdout


@pytest.mark.parametrize(
    ("file", "manifest", "reference"),
    [
        pytest.param(
            "skaffold.yaml",
            skaffold_config("localhost:5111/unknown-service"),
            "localhost:5111/unknown-service",
            id="unknown-name",
        ),
        pytest.param(
            "skaffold.yaml",
            skaffold_config("localhost:5000/console-server"),
            "localhost:5000/console-server",
            id="other-registry",
        ),
        pytest.param(
            "skaffold.yaml",
            skaffold_config("localhost:5111/console-server:v1"),
            "localhost:5111/console-server:v1",
            id="tag",
        ),
        pytest.param(
            "deploy/pod.yaml",
            POD_WITH_IMAGE.format(image="localhost:5111/console-server", extra=""),
            "localhost:5111/console-server",
            id="pod-manifest",
        ),
        pytest.param(
            "deploy/other.yaml",
            skaffold_config("localhost:5111/console-server"),
            "localhost:5111/console-server",
            id="other-file-name",
        ),
        pytest.param(
            "skaffold.yaml",
            "verify:\n  - container:\n      image: localhost:5111/console-server\n",
            "localhost:5111/console-server",
            id="outside-the-artifact-list",
        ),
    ],
)
def test_loopback_registry_reference_outside_the_skaffold_exemption_fails(
    tmp_path: Path,
    run_check: RunCheck,
    write_tree: WriteTree,
    file: str,
    manifest: str,
    reference: str,
) -> None:
    write_tree(tmp_path, {file: manifest})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1, result.stdout
    assert f"{reference} has no @sha256 digest" in result.stdout


def test_yaml_image_with_digest_passes(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(
        tmp_path,
        {"deploy/pod.yaml": POD_WITH_IMAGE.format(image=f"postgres:18.7@{DIGEST}", extra="")},
    )

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout


def test_multi_line_images_environment_value_checks_each_line(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    manifest = f"""\
apiVersion: apps/v1
kind: Deployment
spec:
  template:
    spec:
      containers:
        - name: operator
          image: strimzi/operator@{DIGEST}
          env:
            - name: STRIMZI_KAFKA_IMAGES
              value: |
                4.3.1=quay.io/strimzi/kafka@{DIGEST}
                4.3.2=quay.io/strimzi/kafka:0.52.0-kafka-4.3.2
"""
    write_tree(tmp_path, {"deploy/operator.yaml": manifest})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1
    assert (
        "deploy/operator.yaml:13: quay.io/strimzi/kafka:0.52.0-kafka-4.3.2 has no @sha256 digest"
        in result.stdout
    )
    assert "deploy/operator.yaml:12:" not in result.stdout
    assert "checked 3 references" in result.stdout


@pytest.mark.parametrize(
    ("header", "content", "line"),
    [
        pytest.param(
            "|",
            f"quay.io/strimzi/kafka@{DIGEST}\n\n      quay.io/strimzi/kafka:latest\n",
            6,
            id="literal",
        ),
        pytest.param(">", "quay.io/strimzi/kafka:latest\n", 4, id="folded"),
    ],
)
def test_block_scalar_images_value_reports_the_line_of_the_entry(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, header: str, content: str, line: int
) -> None:
    manifest = f"env:\n  - name: STRIMZI_KAFKA_IMAGES\n    value: {header}\n      {content}"
    write_tree(tmp_path, {"deploy/env.yaml": manifest})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1, result.stdout
    assert (
        f"deploy/env.yaml:{line}: quay.io/strimzi/kafka:latest has no @sha256 digest"
        in result.stdout
    )


def test_environment_value_not_named_for_an_image_is_not_checked(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    manifest = f"""\
spec:
  containers:
    - name: app
      image: ubuntu@{DIGEST}
      env:
        - name: LOG_LEVEL
          value: debug
"""
    write_tree(tmp_path, {"deploy/pod.yaml": manifest})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout
    assert "checked 1 references" in result.stdout


def test_single_image_environment_value_without_digest_fails(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    manifest = """\
env:
  - name: STRIMZI_DEFAULT_TLS_SIDECAR_IMAGE
    value: quay.io/strimzi/kafka:latest
"""
    write_tree(tmp_path, {"deploy/env.yaml": manifest})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1
    assert "deploy/env.yaml:3:" in result.stdout


def test_unparseable_yaml_fails_instead_of_hiding_references(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(tmp_path, {"deploy/broken.yaml": "image: [unclosed\n"})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1
    assert "deploy/broken.yaml:1: cannot parse YAML" in result.stdout


@pytest.mark.parametrize(
    ("source", "line"),
    [
        ('X = DockerImageName.parse("apache/kafka:4.3.2");\n', 1),
        ('class T {\n  Object x = DockerImageName.parse("postgres:18");\n}\n', 2),
        ('val x = DockerImageName.parse("live-processor:dev")\n', 1),
        ('x = DockerImageName.parse("hfp-feed-ingest:dev");\n', 1),
        ('x = DockerImageName.parse("console-server:dev");\n', 1),
        (f'x = DockerImageName.parse("apache/kafka:4.3.2@sha256:{"a" * 63}")\n', 1),
        ("x = DockerImageName.parse(IMAGE)\n", 1),
    ],
)
def test_testcontainers_java_literal_without_digest_fails(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, source: str, line: int
) -> None:
    write_tree(tmp_path, {"console-server/src/test/java/T.java": source})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1, result.stdout
    assert f"console-server/src/test/java/T.java:{line}:" in result.stdout


def test_testcontainers_java_digest_literals_pass(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    source = f'a = DockerImageName.parse("apache/kafka:4.3.2@{DIGEST}");\n'
    write_tree(tmp_path, {"console-server/src/test/kotlin/T.kt": source.replace(";", "")})
    write_tree(tmp_path, {"console-server/build.gradle.kts": source.replace(";", "")})
    write_tree(tmp_path, {"console-server/src/test/java/T.java": source})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout
    assert "checked 3 references" in result.stdout


@pytest.mark.parametrize(
    ("source", "line"),
    [
        ('from testcontainers.core import DockerContainer\nx = DockerContainer("redis:7")\n', 2),
        ('import testcontainers\nx = testcontainers.DockerContainer("redis")\n', 2),
        ("x = DockerContainer(image_name)\n", 1),
    ],
)
def test_testcontainers_python_literal_without_digest_fails(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, source: str, line: int
) -> None:
    write_tree(tmp_path, {"hfp-feed-ingest/tests/test_x.py": source})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1, result.stdout
    assert f"hfp-feed-ingest/tests/test_x.py:{line}:" in result.stdout


def test_testcontainers_python_patched_broker_literal_passes(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(tmp_path, {"t/conftest.py": 'x = DockerContainer("mosquitto:dev")\n'})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout
    assert "checked 1 references" in result.stdout


def test_testcontainers_python_built_processor_literal_passes(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(tmp_path, {"t/conftest.py": 'x = DockerContainer("refinement-processor:dev")\n'})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout
    assert "checked 1 references" in result.stdout


def test_testcontainers_python_other_tag_of_the_processor_fails(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(tmp_path, {"t/conftest.py": 'x = DockerContainer("refinement-processor:latest")\n'})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 1, result.stdout
    assert "t/conftest.py:1:" in result.stdout


def test_testcontainers_python_digest_literal_passes(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(
        tmp_path,
        {"t/test_x.py": f'x = DockerContainer("redis:7@{DIGEST}")\ny = "DockerContainer(1)"\n'},
    )

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout
    assert "checked 1 references" in result.stdout


@pytest.mark.parametrize(
    "ignored", [".planning", "docs", "node_modules", ".git", "build", ".venv", "web/node_modules"]
)
def test_ignored_directories_are_not_scanned(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, ignored: str
) -> None:
    write_tree(
        tmp_path,
        {f"{ignored}/Dockerfile": "FROM ubuntu:24.04\n", "svc/Dockerfile": f"FROM {PINNED}\n"},
    )

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 0, result.stdout
    assert "checked 1 references" in result.stdout


def test_empty_tree_exits_2_instead_of_passing(tmp_path: Path, run_check: RunCheck) -> None:
    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 2
    assert "checked 0 references" in result.stdout


def test_files_with_no_image_references_exit_2(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree
) -> None:
    write_tree(tmp_path, {"deploy/cm.yaml": "kind: ConfigMap\ndata: {a: b}\n", "a.py": "x = 1\n"})

    result = run_check(SCRIPT, "--root", str(tmp_path))

    assert result.returncode == 2


@pytest.mark.parametrize(("min_refs", "expected"), [("2", 0), ("3", 2)])
def test_min_refs_is_the_bound_and_one_past_it(
    tmp_path: Path, run_check: RunCheck, write_tree: WriteTree, min_refs: str, expected: int
) -> None:
    write_tree(tmp_path, {"Dockerfile": f"FROM {PINNED}\nFROM {PINNED}\n"})

    result = run_check(SCRIPT, "--root", str(tmp_path), "--min-refs", min_refs)

    assert result.returncode == expected, result.stdout
