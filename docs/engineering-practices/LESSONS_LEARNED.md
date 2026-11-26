# Lessons Learned

A lesson is a mistake made and fixed, a tool behaviour that surprised, or a workaround found where a tool existed, written so the next session does not repeat it. It is recorded here when it is true of this repository, and in the artifact a reader would open anyway (an ADR, `docs/stack/CONVENTIONS.md`, `CONSTITUTION.md`) when it belongs there. A lesson that only restates a fix already recorded in an ADR is not added.

## Protocol

1. After a failure, whether caught by a check, by review or by the user, ask whether a pattern can be named. If it can, add an entry below the same day.
2. One entry per lesson: a dated heading, then what happened, what would have caught it, and where the fix lives (a file path or a commit).
3. An entry that a check can hold becomes a check, and the entry points at it. A rule that only a reviewer can hold goes to `docs/engineering-practices/ENGINEERING_PREFERENCES.md`.
4. A claim about how a tool behaves carries the version and the date it was observed.
5. Before shipping a phase, read the entries added since the last phase and remove any that a check now holds.

## Entries

None yet.
