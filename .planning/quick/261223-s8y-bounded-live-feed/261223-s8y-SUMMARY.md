---
phase: quick-261223-s8y
plan: 01
status: complete
subsystem: cluster
tags: [fish, systemd-run, flipt, live-feed, nonprod]
requires: ["261223-s8v", "261223-s8w"]
provides:
  - "mise run nonprod:live-feed on <minutes> | off"
  - "off-timer unit hsl-live-feed-off on netcup-hsl"
key-files:
  created:
    - scripts/cluster/lifecycle/live_feed.fish
    - .planning/todos/completed/2026-12-23-switch-live-feed-on-for-a-bounded-time.md
  modified:
    - scripts/cluster/lifecycle/feed_flag.fish
    - scripts/cluster/lifecycle/deploy.fish
    - scripts/cluster/lifecycle/run.fish
    - scripts/cluster/lifecycle/state.fish
    - scripts/cluster/cluster.fish
    - mise.toml
    - docs/engineering-practices/NONPROD.md
    - docs/engineering-practices/CONSTITUTION.md
    - docs/engineering-practices/PERFORMANCE.md
  deleted:
    - .planning/todos/pending/2026-12-23-switch-live-feed-on-for-a-bounded-time.md
decisions:
  - "live-feed on arms the off-timer on the server before it writes the flag, and takes 1 to 1500 minutes"
  - "live-feed off takes no cluster lock"
actuals:
  tokens: 7900
  tasks: 3
  commits: 5
commits: 5
plan_head_before: 98ead03bf02fc596ff1b361c93a86631ae2162ae
plan_head_after: 4b760b22f9d240a9efa1ea295130a5caa4e905e1
completed: 2026-12-24
---

# Quick 261223-s8y: a bounded live feed on nonprod

`mise run nonprod:live-feed on <minutes>` arms a switch-off on netcup-hsl and only then turns HSL's feed on;
`mise run nonprod:live-feed off` ends it early. HSL's feed was never turned on, so a successful `on` is unproven.

## Commits

| Commit | What |
|---|---|
| `691c730b` | `off`, the off-timer, `ingest_names_broker` moved to `feed_flag.fish` |
| `911bd2a3` | fix: `ssh -n` on the timer's two SSH calls |
| `f8d81ccf` | `on`, the argument range, the new remedy in `nonprod:run`'s refusals |
| `2d3543b2` | NONPROD.md, the Constitution, PERFORMANCE.md; the todo closed |
| `4b760b22` | comment-only fixes from the comment review |

`gate.fish --fast` passed on each commit (pre-commit hook). `--full` was not run.

## What was run, and seen

- A one-minute timer fired with no session attached; its write reached Flipt, and both units were gone afterwards.
- With Flipt at 0 replicas when it fired, the unit failed, sat in auto-restart, and succeeded once Flipt was back
  (restart counter 1). Flipt is back at 1/1.
- A second arming replaced the first. `off` removed the timer, exited 0 with the lock held and without it, and
  exited 1 with no cluster to reach.
- `on 1` with `KUBECONFIG=/dev/null`: the timer was armed, the write failed, the timer stayed and fired.
- `on 1` with a stand-in `ssh` that fails the arming: one write was tried, the one of `off`.
- `on 1` and `on 1500` with the lock held: refused with status 1, no timer armed.
- Eleven malformed or out-of-range argument lists and two quoted ones: status 2.
- The two flag bodies differ in `enabled`. Waiting for HSL's broker with the flag off failed after 31 s.
- `nonprod:run`'s refusal names `mise run nonprod:live-feed off` (seen on the "could not be read" path).

The `on` checks and the refusal ran before the comment-only commit `4b760b22`, and were not rerun after it
(`fish -n` and the gate were).

## The feed stayed off

The flag reads `off`. The ingest pod's log goes back to 2026-12-23 20:29 and holds one `broker_selected` line,
naming `mosquitto`, and no line naming `mqtt.hsl.fi`. The timer's journal for the day holds no write with
`"enabled":true`. Every `on` ran with `KUBECONFIG=/dev/null`, first proven to reach `kubectl` through mise and fish.

The plan asked to show this from Flipt's log. Scaling Flipt to 0 replaced the pod, so its log before 16:39 UTC is
gone; the ingest's log stands in.

No timer is left armed on the server. The SSH tunnel to nonprod is open, as `nonprod:run` leaves it.
Nothing was pushed, nothing was deployed, and no command ran against `hsl-prod`.

## Deviations from the plan

**1. [Rule 1 - Bug] A call that had not finished could report success.** `timeout` puts `ssh` in a background
process group. On a pseudo-terminal with connection sharing off, a keypress during the call left `timeout` and
`ssh` stopped, and fish reported status 0 with no output. In `on` this could have turned the flag on after a
failed arming. Fixed with `ssh -n` (`911bd2a3`). Seen both ways on `arm_live_feed_off`: before, status 0 and an
empty time; after, status 0 and the time. With this machine's `ControlMaster auto` the stop did not reproduce.
No test holds it: the project writes none for code that only drives `ssh` and systemd. A test would need a
pseudo-terminal and a stand-in `ssh` that reads stdin.

**2. [Rule 2] `timeout 30` on the arm and disarm calls**, as their `kubectl` neighbours have, so a hung call
cannot delay the write of `on` past a short timer.

**3. [Rule 2] `on` also requires the printed switch-off time** as proof that the arming ran to its end.

**4. [Rule 1] The header of `state.fish`** said every command that changes a cluster holds the lock; `live-feed off`
does not.

**5. `off` exits 1 when the timer cannot be removed**, after still checking the ingest. The plan did not say.

**6. The comment review dropped "(D-08 of Phase 5)"** from `feed_flag.fish`'s header, which the plan had asked for:
the rubric rejects planning tokens in comments.

## Reviews

**Comments.** `review-comments` has no fish or TOML parser and enumerated 0 units, which is no result. The added
comment lines were graded by hand by their author against its rubric, and what failed was fixed in `4b760b22`.

**`rushmore` review** of `98ead03b..HEAD`, run by the author, names read by hand (no fish rules in
`code-inventory`). No independent reader has seen this diff.

- `EP-02` (a bug fix ships with a failing test): not met for deviation 1, for the reason given there.
- `EP-10` (tunables live apart): `cluster_broker_switch_limit`, `cluster_live_feed_ssh_limit` and the unit's two
  30 and 60 s settings sit beside their one user, as `cluster_clock_limit` does in `run.fish`. Not changed.
- No finding on `EP-04`, `EP-12`, `EP-17`, `X-01`, placement or cohesion. Test rules not judged: no test file.

`review-tests` does not apply.

## Known gap

An `off` run while an `on` is still working can remove the timer just armed and leave the flag on with no end.
It follows from `off` taking no lock. The window is the few seconds in which `on` works. The script's header and
NONPROD.md say not to do it; nothing prevents it.

## Not proven, because the feed stayed off

| Unproven | What stands in |
|---|---|
| A real `on`, from the write Flipt accepts to the ingest naming HSL's broker | the deleted script's writes of `true`, accepted on 2026-12-20 and 2026-12-21; the body check; the failing wait |
| The timer turning a flag that is on to off | its writes of `off` over `off`, accepted by Flipt |
| The line `on` ends with | nothing; it has not been printed |

The history of the old script's writes is the plan's reading of `05.3-MEASUREMENTS.md`; it was not re-read here.

## Not tried

A reboot of the server with a timer armed.

## For the user

- The first real use proves the rest in about five minutes: `mise run nonprod:live-feed on 2`, then after two
  minutes the ingest's newest `broker_selected` line names `mosquitto` again. Nobody runs it before you say so.
- A proposed line for `CLAUDE.md`, "Nonprod cluster": "The flag is switched on with
  `mise run nonprod:live-feed on <minutes>`, only when the user asks for it."

## For the coordinator

- STATE.md line 638, the Pending Todos entry "Switch live-feed on for a bounded time", can go.
- `.planning/quick-batches/261223-s8t/BATCH.json` was left as found, uncommitted.

## Self-Check: PASSED

The five commits are ancestors of HEAD; `live_feed.fish`, `feed_flag.fish` and the completed todo exist; the
pending todo is gone.

## Review warnings left unfixed (added at the close of phase 6, 2026-12-25)

From phase 6's `06-REVIEW.md`:

- **WR-05 (`EP-10`):** `cluster_broker_switch_limit` and `cluster_live_feed_ssh_limit` sit in `live_feed.fish`, beside their users.
- **WR-10 (`EP-02`):** the fix that keeps the off-timer's `ssh` calls away from the terminal (`911bd2a3`, `ssh -n`) has no test that fails without it.
