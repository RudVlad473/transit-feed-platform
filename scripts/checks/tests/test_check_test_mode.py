"""check_test_mode.py exits 1 on a render that carries the ingest's test mode."""

import pytest
from check_harness import RunCheck

SCRIPT = "check_test_mode.py"

CONFIG_MAP_KEY = """
apiVersion: v1
kind: ConfigMap
metadata:
  name: settings
data:
  TEST_ENVIRONMENT: "true"
"""

# The ingest reads its environment names whatever their case.
CONFIG_MAP_KEY_IN_LOWER_CASE = """
apiVersion: v1
kind: ConfigMap
metadata:
  name: settings
data:
  test_environment: "true"
"""

ENV_ENTRY = """
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  template:
    spec:
      containers:
        - name: app
          image: svc:dev
          env:
            - name: TEST_ENVIRONMENT
              value: "true"
"""

BROKER_NAME = """
apiVersion: v1
kind: ConfigMap
metadata:
  name: mosquitto-config-7k2h9d
"""

BROKER_LABEL = """
apiVersion: v1
kind: ServiceAccount
metadata:
  name: broker
  labels:
    app.kubernetes.io/name: mosquitto
"""

BUILT_BROKER_IMAGE = """
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  template:
    spec:
      containers:
        - name: app
          image: mosquitto:dev
"""

OFFICIAL_BROKER_IMAGE = """
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  template:
    spec:
      initContainers:
        - name: app
          image: docker.io/library/eclipse-mosquitto:2.0.23@sha256:0000
"""

CLEAN = """
apiVersion: v1
kind: ConfigMap
metadata:
  name: settings
data:
  MQTT_HOST: mqtt.hsl.fi
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  labels:
    app.kubernetes.io/name: web
spec:
  template:
    spec:
      containers:
        - name: app
          image: svc:dev
          env:
            - name: MQTT_PORT
              value: "1883"
"""


@pytest.mark.parametrize(
    ("render", "named"),
    [
        pytest.param(CONFIG_MAP_KEY, "ConfigMap/settings: ", id="config-map-key"),
        pytest.param(CONFIG_MAP_KEY_IN_LOWER_CASE, "ConfigMap/settings: ", id="lower-case-key"),
        pytest.param(ENV_ENTRY, "Deployment/web: ", id="env-entry"),
        pytest.param(BROKER_NAME, "ConfigMap/mosquitto-config-7k2h9d: ", id="broker-name"),
        pytest.param(BROKER_LABEL, "ServiceAccount/broker: ", id="broker-label"),
        pytest.param(BUILT_BROKER_IMAGE, "Deployment/web: ", id="built-broker-image"),
        pytest.param(OFFICIAL_BROKER_IMAGE, "Deployment/web: ", id="official-broker-image"),
    ],
)
def test_a_render_carrying_test_mode_fails_and_names_the_object(
    run_check: RunCheck, render: str, named: str
) -> None:
    result = run_check(SCRIPT, stdin=render)

    assert result.returncode == 1, result.stderr
    assert result.stdout.startswith(named), result.stdout


def test_a_render_without_test_mode_passes(run_check: RunCheck) -> None:
    result = run_check(SCRIPT, stdin=CLEAN)

    assert result.returncode == 0, result.stdout


@pytest.mark.parametrize("render", ["", "---\n---\n", "just: data\n"])
def test_input_without_a_kubernetes_object_exits_2(run_check: RunCheck, render: str) -> None:
    result = run_check(SCRIPT, stdin=render)

    assert result.returncode == 2, result.stdout
