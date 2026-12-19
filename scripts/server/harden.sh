#!/usr/bin/env bash
# Locks down a fresh Debian server: key-only SSH, a firewall, security updates, swap.
#
# The firewall's input chain accepts SSH only. A port that Docker publishes passes that chain (80 and
# 443 here): what keeps every other one private is Docker's loopback default (bootstrap.sh) and the
# explicit addresses of deploy/server/k3d/cluster.yaml.
# Bash, not fish: a fresh server has no fish. Run from the repo root: ssh <host> bash -s < scripts/server/harden.sh
# Safe to run again. The firewall, its rules file included, reverts by itself unless the caller
# stops the timer (systemctl stop hsl-firewall-rollback.timer) after proving that a new SSH login works.
set -euo pipefail

test -s /root/.ssh/authorized_keys || {
    echo "no authorized key for root: refusing to turn password login off" >&2
    exit 1
}

# sshd takes the first value it reads, so this file sorts before any other drop-in.
printf '%s\n' \
    'PasswordAuthentication no' \
    'KbdInteractiveAuthentication no' \
    'PermitRootLogin prohibit-password' >/etc/ssh/sshd_config.d/00-hsl.conf
sshd -t
systemctl reload ssh

# nftables loads this file at boot, so the rollback has to put the old one back too. While an earlier
# run's rollback is still pending, the file holds rules nobody has confirmed: its backup is kept.
rules=/etc/nftables.conf
backup=$rules.before-hsl
if ! systemctl is-active --quiet hsl-firewall-rollback.timer; then
    rm -f "$backup"
    if test -e "$rules"; then
        cp -p "$rules" "$backup"
    fi
fi

# Only this table is replaced, never the whole ruleset, which would remove Docker's rules.
printf '%s\n' \
    '#!/usr/sbin/nft -f' \
    'table inet hsl_filter' \
    'delete table inet hsl_filter' \
    'table inet hsl_filter {' \
    '    chain input {' \
    '        type filter hook input priority filter; policy drop;' \
    '        ct state established,related accept' \
    '        ct state invalid drop' \
    '        iifname { "lo", "docker0", "br-*" } accept' \
    '        meta l4proto { icmp, ipv6-icmp } accept' \
    '        udp dport { 68, 546 } accept' \
    '        tcp dport 22 accept' \
    '    }' \
    '}' >"$rules"
nft -c -f "$rules"
if test -e "$backup"; then
    restore="cp -p $backup $rules"
else
    restore="rm -f $rules"
fi
systemctl stop hsl-firewall-rollback.timer 2>/dev/null || true
# The table goes first, because that is what lets SSH in again.
systemd-run --quiet --unit=hsl-firewall-rollback --on-active=180 \
    /bin/sh -c "/usr/sbin/nft delete table inet hsl_filter; $restore"
nft -f "$rules"
systemctl enable --quiet nftables

export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq unattended-upgrades >/dev/null
printf '%s\n' \
    'APT::Periodic::Update-Package-Lists "1";' \
    'APT::Periodic::Unattended-Upgrade "1";' >/etc/apt/apt.conf.d/20auto-upgrades
systemctl enable --quiet --now unattended-upgrades

if ! swapon --show=NAME --noheadings | grep -qx /swapfile; then
    test -f /swapfile || fallocate -l 4G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile >/dev/null
    swapon /swapfile
fi
grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >>/etc/fstab

echo "applied"
