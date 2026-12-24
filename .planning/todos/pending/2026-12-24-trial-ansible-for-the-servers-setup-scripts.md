---
created: 2026-12-24T17:00:00Z
title: Trial Ansible for the server's setup scripts, starting with the front proxy
area: cluster
severity: minor
files:
  - scripts/cluster/lifecycle/front_proxy.fish
  - scripts/cluster/lifecycle/k3d_cluster.fish
  - scripts/cluster/lifecycle/prod_bootstrap.fish
  - scripts/server/bootstrap.sh
  - scripts/server/harden.sh
---

## Problem

These scripts read the server's current state and change only what differs, by hand: about 700 lines on 2026-12-24.

## Solution

Trial Ansible on `front_proxy.fish` first, the most self-contained one: networks, attaching the k3d nodes (`community.docker.docker_network` has `connected` and `appends`), recreating the proxy when its settings change, copying the routes file. Go further only if the playbook is clearly smaller and easier to read than the script. Do it when the server next needs a change, not during Phase 6.

Unconfirmed: the size saved (guessed at about half), and anything beyond the Docker modules' documentation. The memory-cap workaround in `k3d_cluster.fish` would stay as shell commands.

Terraform was considered the same day and set aside for simplification: no resource was found for attaching a container k3d created, and it needs a state file.
