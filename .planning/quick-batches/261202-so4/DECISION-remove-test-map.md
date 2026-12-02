# User decision (2026-12-02): remove the test-map check

"remove it": no tags and no JSON. Delete `scripts/checks/check_test_map.py`, its tests, the
`test-map` gate step and every `test-map.json`; mark `VER-03` dropped by the user; update
`docs/stack/CONVENTIONS.md`, the Constitution and the entity router.

When: as its own commit right after item 261202-so9 lands (its executor holds the tree until then).
Every later executor is told not to add or edit `test-map.json`, whatever its plan says.
