# Cut the checks that are not worth their upkeep

Status: approved 2026-12-12.

## Intent

Less custom code to keep track of. The earlier trials
(`.planning/phases/04-live-map-hardening/04-36-SUMMARY.md`) showed that swapping a tool in removes
little, so this change drops rules instead. No new tool.

## Cuts

| | Remove | Replace with | Accepted loss |
|---|---|---|---|
| A | `scripts/checks/check_python_pins.py` and the gate step `python-pins` | A short gate step `python-floor`: every `requires-python`, in each `pyproject.toml` and each PEP 723 block, equals `>=3.NN` from `target-version` of `[tool.ruff]` in the root `pyproject.toml` | A `>=` dependency, or a `pyproject.toml` with dependencies and no lock, goes unnoticed |
| B | `scripts/cluster/deploy/check_console_assets.fish`, the task `nonprod:check-console-assets`, their lines in the Constitution and `PERFORMANCE.md` | Nothing | No command shows an old console bundle after a failed or skipped deploy |
| C | `check_pin_gate_fails` and the gate step `pin-gate-rejects-4.4.0` | Nothing; `verifyKafkaClients` itself stays in the Gradle build | A `verifyKafkaClients` that stops checking goes unnoticed |
| D | `scripts/checks/ast-grep/rule-tests/`, `testConfigs` in `sgconfig.yml`, `ast-grep test` in the gate and the Constitution | Nothing; `ast-grep scan` stays | A rule that stops matching passes silently |

## Constraints

- The new `python-floor` step fails when it finds no `requires-python`, as the other checks do.
- It is shown to fail once on a wrong floor in a `pyproject.toml` and once on a wrong floor in a
  PEP 723 block, then to pass on the clean tree. It gets no test file.
- The three comments that name `check_python_pins.py` (root and both service `pyproject.toml`) name
  the gate step instead.
- After the edit, no mention of a removed file, step or task remains outside `.planning/` and
  records of past reviews.
- `rushmore update` runs before the change is finished.

## Not changed

The image digest, event log and workload checks, the Schema Registry scripts, the model generator,
and the gate's stall report.

## Approaches

1. **Drop rules (picked).** No new tool or language. Removes about 360 lines, an estimate.
2. **Move the manifest checks to conftest.** One known tool, but a second language and about the
   same amount of logic. Not picked: it does not reduce what there is to keep track of.
