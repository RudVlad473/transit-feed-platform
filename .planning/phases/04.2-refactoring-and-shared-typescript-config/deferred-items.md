# Deferred items, phase 04.2

## From plan 04.2-04: two gaps in the firewall rollback of `scripts/server/harden.sh`

Both were there before the plan. Found by reading; neither was run on a server.

- A reboot inside the 180 s confirmation window loads the new rules: the transient rollback timer does
  not survive a reboot, and `nftables` is already enabled with the new `/etc/nftables.conf`.
- If `nft -c -f` rejects the new file, the script stops with that file in `/etc/nftables.conf` and no
  rollback armed. The backup is at `/etc/nftables.conf.before-hsl`.

## From plan 04.2-21: `feed-latency.spec.ts` fails on nonprod, with and without the plan's change

The meter's "Received to screen" reads 1.6 to 2.5 s where the spec expects at least the 3 s playback delay
(`specs/scenario-map/feed-latency.spec.ts:32`). It failed 4 times on the plan's code (2.5 in the full run, then 1.6, 1.8, 1.7) and 2 times (1.6, 1.6) on the tree with the plan's commit reverted and deployed, so the plan did not
cause it. It passed in plan 04.2-20's run on 2026-12-11. Not investigated: the clock sync between the browser and
console-server (`services/console-client/src/pages/live-vehicles/latency/clock-sync.ts`) is the first place to look.

Plan 04.2-22 saw it again on its own run: "Received to screen" 2.6 against the floor of 3; the other 10 cases of `browser:scenario-map` passed. The fix is plan 04.2-30.
