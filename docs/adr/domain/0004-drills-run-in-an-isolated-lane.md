# Drills run in a Drill lane that cannot reach the Live lane

Status: accepted 2026-11-23.

Fault buttons may be public, so a visitor can break things. Faults are therefore injected only into separate `drill.*` topics and a separate processor, and a check after every Drill confirms that the Live lane's counters and outputs did not change. The alternative, injecting faults into the real pipeline, would show the same recovery but lets any visitor corrupt the live map.
