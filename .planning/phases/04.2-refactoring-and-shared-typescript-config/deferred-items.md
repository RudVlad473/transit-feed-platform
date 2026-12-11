# Deferred items, phase 04.2

## From plan 04.2-04: two gaps in the firewall rollback of `scripts/server/harden.sh`

Both were there before the plan. Found by reading; neither was run on a server.

- A reboot inside the 180 s confirmation window loads the new rules: the transient rollback timer does
  not survive a reboot, and `nftables` is already enabled with the new `/etc/nftables.conf`.
- If `nft -c -f` rejects the new file, the script stops with that file in `/etc/nftables.conf` and no
  rollback armed. The backup is at `/etc/nftables.conf.before-hsl`.
