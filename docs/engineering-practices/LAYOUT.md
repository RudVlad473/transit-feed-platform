<!-- markdownlint-disable MD013 -->

# Layout: detail and reasons

The rules are in [CONSTITUTION.md](CONSTITUTION.md) Section 1. This file holds what stands behind them.

## Hexagonal presets

The presets are in `custom-ai-skills`: `docs/reference/architecture-presets/hexagonal/README.md`, `hexagonal/java.md` and `hexagonal/python.md`. The inbound and outbound split of the Python services follows the "Which side" table of that `README.md`.

## PySpark in the processor's core

`refinement-processor`'s importing PySpark in `application` is deliberate, since the use case builds the DataFrame query and holds the stateful operator (phase 4 D-14, phase 04.2 D-06).

## Log format

`logging.structured.format.console: ecs` is Spring Boot's own format (user decision D-13 of phase 04.2).
