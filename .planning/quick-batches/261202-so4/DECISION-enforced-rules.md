# User decision (2026-12-02): retrofit "enforced rules stay out of the Constitution"

Option 1: delete every fully enforced row and preference; cut a partly enforced one to the part
only a reviewer can check. Applies to `docs/engineering-practices/CONSTITUTION.md` and
`ENGINEERING_PREFERENCES.md` (X-05 included). Decide "enforced" per rule by reading the check or
config, not by the row's own Enforcement cell.

No `custom-ai-skills` todo is needed: commit `16a65e44` there ("keep tool-enforced rules out of the
Constitution") already changed `rushmore`. Read the skill's current text before the retrofit and
follow its rule.

When: after the last batch item and the React lint rules (they change what is enforced).
