"""check_workload_spec.py exits 1 on a workload missing resources, probes or with a credential."""

import copy
from pathlib import Path
from typing import Any

import pytest
import yaml
from check_harness import RunCheck

SCRIPT = "check_workload_spec.py"
RESOURCES = {
    "requests": {"cpu": "100m", "memory": "128Mi"},
    "limits": {"cpu": "500m", "memory": "256Mi"},
}
PROBE = {"httpGet": {"path": "/", "port": 8080}}
LONG_RUNNING = ["Deployment", "StatefulSet", "DaemonSet"]


def container(drop: tuple[str, ...] = (), **fields: Any) -> dict[str, Any]:
    spec: dict[str, Any] = {
        "name": "app",
        "image": "svc@sha256:" + "a" * 64,
        "resources": copy.deepcopy(RESOURCES),
        "readinessProbe": PROBE,
        "livenessProbe": PROBE,
    }
    spec.update(fields)
    for key in drop:
        del spec[key]
    return spec


def workload(kind: str, containers: list[dict[str, Any]], init: list[dict[str, Any]] | None = None):
    pod: dict[str, Any] = {"containers": containers}
    if init is not None:
        pod["initContainers"] = init
    template = {"template": {"spec": pod}}
    if kind == "CronJob":
        spec: dict[str, Any] = {"jobTemplate": {"spec": template}}
    else:
        spec = template
    return {"apiVersion": "v1", "kind": kind, "metadata": {"name": "web"}, "spec": spec}


def render(*documents: dict[str, Any]) -> str:
    return yaml.safe_dump_all(documents)


def resources_without(path: tuple[str, str]) -> dict[str, Any]:
    resources = copy.deepcopy(RESOURCES)
    del resources[path[0]][path[1]]
    return resources


@pytest.mark.parametrize("kind", [*LONG_RUNNING, "Job", "CronJob"])
def test_workload_with_resources_and_probes_passes(run_check: RunCheck, kind: str) -> None:
    result = run_check(SCRIPT, stdin=render(workload(kind, [container()])))

    assert result.returncode == 0, result.stdout
    assert "checked 1 workloads" in result.stdout


@pytest.mark.parametrize("kind", [*LONG_RUNNING, "Job", "CronJob"])
@pytest.mark.parametrize(
    "resources",
    [
        None,
        {},
        {"requests": RESOURCES["requests"]},
        {"limits": RESOURCES["limits"]},
        resources_without(("limits", "memory")),
        resources_without(("limits", "cpu")),
        resources_without(("requests", "memory")),
        resources_without(("requests", "cpu")),
    ],
)
def test_container_without_complete_requests_and_limits_fails(
    run_check: RunCheck, kind: str, resources: dict[str, Any] | None
) -> None:
    app = container(drop=("resources",)) if resources is None else container(resources=resources)

    result = run_check(SCRIPT, stdin=render(workload(kind, [app])))

    assert result.returncode == 1, result.stdout
    assert f"{kind}/web/app: " in result.stdout
    assert "resources" in result.stdout


@pytest.mark.parametrize("kind", LONG_RUNNING)
@pytest.mark.parametrize("probe", ["readinessProbe", "livenessProbe"])
def test_long_running_container_without_a_probe_fails(
    run_check: RunCheck, kind: str, probe: str
) -> None:
    result = run_check(SCRIPT, stdin=render(workload(kind, [container(drop=(probe,))])))

    assert result.returncode == 1, result.stdout
    assert f"{kind}/web/app: no {probe}" in result.stdout


def test_every_container_of_a_long_running_workload_is_checked(run_check: RunCheck) -> None:
    sidecar = container(name="sidecar", drop=("livenessProbe",))

    result = run_check(SCRIPT, stdin=render(workload("Deployment", [container(), sidecar])))

    assert result.returncode == 1
    assert "Deployment/web/sidecar: no livenessProbe" in result.stdout
    assert "Deployment/web/app:" not in result.stdout


@pytest.mark.parametrize("kind", ["Job", "CronJob"])
def test_batch_containers_need_resources_but_no_probes(run_check: RunCheck, kind: str) -> None:
    app = container(drop=("readinessProbe", "livenessProbe"))

    result = run_check(SCRIPT, stdin=render(workload(kind, [app])))

    assert result.returncode == 0, result.stdout


def test_init_container_needs_resources_but_no_probes(run_check: RunCheck) -> None:
    init = container(name="migrate", drop=("readinessProbe", "livenessProbe"))

    result = run_check(SCRIPT, stdin=render(workload("Deployment", [container()], [init])))

    assert result.returncode == 0, result.stdout


def test_init_container_without_resources_fails(run_check: RunCheck) -> None:
    init = container(name="migrate", drop=("resources", "readinessProbe", "livenessProbe"))

    result = run_check(SCRIPT, stdin=render(workload("StatefulSet", [container()], [init])))

    assert result.returncode == 1
    assert "StatefulSet/web/migrate: " in result.stdout
    assert "StatefulSet/web/app:" not in result.stdout


def strimzi(kind: str, spec: dict[str, Any]) -> dict[str, Any]:
    api = {"apiVersion": "kafka.strimzi.io/v1", "kind": kind, "metadata": {"name": "pool"}}
    return {**api, "spec": spec}


@pytest.mark.parametrize(
    "spec",
    [
        {"replicas": 1},
        {"replicas": 1, "resources": {}},
        {"replicas": 1, "resources": {"requests": RESOURCES["requests"]}},
        {"replicas": 1, "resources": {"limits": RESOURCES["limits"]}},
        {"replicas": 1, "resources": resources_without(("limits", "memory"))},
    ],
)
def test_kafka_node_pool_without_complete_resources_fails(
    run_check: RunCheck, spec: dict[str, Any]
) -> None:
    result = run_check(SCRIPT, stdin=render(strimzi("KafkaNodePool", spec)))

    assert result.returncode == 1, result.stdout
    assert "KafkaNodePool/pool: " in result.stdout
    assert "resources" in result.stdout


def test_kafka_node_pool_with_resources_passes(run_check: RunCheck) -> None:
    spec = {"replicas": 1, "resources": RESOURCES}

    result = run_check(SCRIPT, stdin=render(strimzi("KafkaNodePool", spec)))

    assert result.returncode == 0, result.stdout
    assert "checked 1 workloads" in result.stdout


@pytest.mark.parametrize(
    "topic_operator",
    [{}, {"resources": {}}, {"resources": {"requests": RESOURCES["requests"]}}],
)
def test_kafka_topic_operator_without_complete_resources_fails(
    run_check: RunCheck, topic_operator: dict[str, Any]
) -> None:
    spec = {"entityOperator": {"topicOperator": topic_operator}}

    result = run_check(SCRIPT, stdin=render(strimzi("Kafka", spec)))

    assert result.returncode == 1, result.stdout
    assert "Kafka/pool: topicOperator" in result.stdout


@pytest.mark.parametrize(
    "spec",
    [
        {"entityOperator": {"topicOperator": {"resources": RESOURCES}}},
        {"entityOperator": {"userOperator": {}}},
        {"kafka": {"version": "4.3.2"}},
    ],
)
def test_kafka_resource_passes_when_its_topic_operator_has_resources_or_is_absent(
    run_check: RunCheck, spec: dict[str, Any]
) -> None:
    result = run_check(SCRIPT, stdin=render(strimzi("Kafka", spec)))

    assert result.returncode == 0, result.stdout


@pytest.mark.parametrize(
    "name",
    [
        "DB_PASSWORD",
        "PASSWD",
        "CLIENT_SECRET",
        "GITHUB_TOKEN",
        "REGISTRY_API_KEY",
        "apikey",
        "TLS_PRIVATE_KEY",
        "AWS_CREDENTIALS",
        "db_password",
    ],
)
def test_literal_credential_env_value_fails(run_check: RunCheck, name: str) -> None:
    app = container(env=[{"name": name, "value": "hunter2"}])

    result = run_check(SCRIPT, stdin=render(workload("Deployment", [app])))

    assert result.returncode == 1, result.stdout
    assert f"Deployment/web/app: env {name} has a literal value" in result.stdout


def test_literal_credential_in_an_init_container_fails(run_check: RunCheck) -> None:
    init = container(
        name="migrate",
        drop=("readinessProbe", "livenessProbe"),
        env=[{"name": "DB_PASSWORD", "value": "hunter2"}],
    )

    result = run_check(SCRIPT, stdin=render(workload("Job", [container()], [init])))

    assert result.returncode == 1
    assert "Job/web/migrate: env DB_PASSWORD has a literal value" in result.stdout


def test_credential_env_from_a_secret_reference_passes(run_check: RunCheck) -> None:
    reference = {"secretKeyRef": {"name": "db", "key": "password"}}
    app = container(env=[{"name": "DB_PASSWORD", "valueFrom": reference}])

    result = run_check(SCRIPT, stdin=render(workload("Deployment", [app])))

    assert result.returncode == 0, result.stdout


@pytest.mark.parametrize(
    "entry",
    [
        {"name": "LOG_LEVEL", "value": "debug"},
        {"name": "KAFKA_BOOTSTRAP_SERVERS", "value": "kafka:9092"},
        {"name": "DB_PASSWORD", "value": ""},
    ],
)
def test_non_credential_or_empty_env_value_passes(
    run_check: RunCheck, entry: dict[str, str]
) -> None:
    result = run_check(SCRIPT, stdin=render(workload("Deployment", [container(env=[entry])])))

    assert result.returncode == 0, result.stdout


@pytest.mark.parametrize("field", ["data", "stringData"])
def test_secret_object_with_data_fails(run_check: RunCheck, field: str) -> None:
    secret = {
        "apiVersion": "v1",
        "kind": "Secret",
        "metadata": {"name": "db"},
        field: {"k": "dg=="},
    }

    result = run_check(SCRIPT, stdin=render(workload("Deployment", [container()]), secret))

    assert result.returncode == 1, result.stdout
    assert f"Secret/db: {field} is committed" in result.stdout


def test_secret_object_without_data_passes(run_check: RunCheck) -> None:
    secret = {"apiVersion": "v1", "kind": "Secret", "metadata": {"name": "db"}, "type": "Opaque"}

    result = run_check(SCRIPT, stdin=render(workload("Deployment", [container()]), secret))

    assert result.returncode == 0, result.stdout


def test_config_map_value_with_a_pem_header_fails(run_check: RunCheck) -> None:
    config = {
        "apiVersion": "v1",
        "kind": "ConfigMap",
        "metadata": {"name": "tls"},
        "data": {"key.pem": "-----BEGIN PRIVATE KEY-----\nMII\n-----END PRIVATE KEY-----\n"},
    }

    result = run_check(SCRIPT, stdin=render(workload("Deployment", [container()]), config))

    assert result.returncode == 1, result.stdout
    assert "ConfigMap/tls: key.pem contains a PEM header" in result.stdout


def test_plain_config_map_passes(run_check: RunCheck) -> None:
    config = {
        "apiVersion": "v1",
        "kind": "ConfigMap",
        "metadata": {"name": "settings"},
        "data": {"LOG_LEVEL": "debug"},
    }

    result = run_check(SCRIPT, stdin=render(workload("Deployment", [container()]), config))

    assert result.returncode == 0, result.stdout


def test_violations_in_one_document_do_not_hide_those_in_another(run_check: RunCheck) -> None:
    bad_one = workload("Deployment", [container(drop=("resources",))])
    bad_two = workload("StatefulSet", [container(drop=("readinessProbe",))])

    result = run_check(SCRIPT, stdin=render(bad_one, bad_two))

    assert result.returncode == 1
    assert "Deployment/web/app: " in result.stdout
    assert "StatefulSet/web/app: no readinessProbe" in result.stdout
    assert "checked 2 workloads" in result.stdout


def test_file_argument_is_read_instead_of_stdin(run_check: RunCheck, tmp_path: Path) -> None:
    manifest = tmp_path / "manifest.yaml"
    manifest.write_text(render(workload("Deployment", [container(drop=("resources",))])))

    result = run_check(SCRIPT, "--file", str(manifest))

    assert result.returncode == 1
    assert "Deployment/web/app: " in result.stdout


def test_list_kind_is_flattened(run_check: RunCheck) -> None:
    listing = {
        "apiVersion": "v1",
        "kind": "List",
        "items": [workload("Deployment", [container(drop=("resources",))])],
    }

    result = run_check(SCRIPT, stdin=render(listing))

    assert result.returncode == 1
    assert "Deployment/web/app: " in result.stdout


def test_unparseable_yaml_fails(run_check: RunCheck) -> None:
    result = run_check(SCRIPT, stdin="kind: [unclosed\n")

    assert result.returncode == 1
    assert "cannot parse" in result.stdout


def test_empty_input_exits_2_instead_of_passing(run_check: RunCheck) -> None:
    result = run_check(SCRIPT, stdin="")

    assert result.returncode == 2
    assert "checked 0 workloads" in result.stdout


def test_input_with_no_workload_exits_2(run_check: RunCheck) -> None:
    config = {"apiVersion": "v1", "kind": "ConfigMap", "metadata": {"name": "c"}, "data": {}}

    result = run_check(SCRIPT, stdin=render(config, {"kind": "Service", "metadata": {"name": "s"}}))

    assert result.returncode == 2
