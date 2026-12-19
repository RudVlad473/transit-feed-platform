#!/usr/bin/env bash
# Install what the clusters need on a server that harden.sh has locked down.
# Versions, key and checksum are pinned here; changing one is a new approval.
# Bash, not fish: a fresh server has no fish. Run from the repo root: ssh <host> bash -s < scripts/server/bootstrap.sh
# Safe to run again.
set -euo pipefail

docker_key_fingerprint=9DC858229FC7DD38854AE2D88D81803C0EBFCD88
docker_packages=(
    'docker-ce=5:29.10.1-1~debian.13~trixie'
    'docker-ce-cli=5:29.10.1-1~debian.13~trixie'
    'containerd.io=2.4.2-4~debian.13~trixie'
    'docker-buildx-plugin=0.39.1-1~debian.13~trixie'
)
k3d_url=https://github.com/k3d-io/k3d/releases/download/v5.9.0/k3d-linux-amd64
k3d_sha256=06d8f25bc3a971c4eb29e0ff08429b180402db0f4dec838c9eac427e296800a0

nft list table inet hsl_filter >/dev/null 2>&1 || {
    echo "no nft table inet hsl_filter: run scripts/server/harden.sh first" >&2
    exit 1
}

scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT

# Written before Docker is installed, so that its first network is already created with it. A -p
# without an address then binds to loopback: published ports bypass the firewall's input chain.
mkdir -p /etc/docker
printf '%s\n' \
    '{' \
    '  "ip": "127.0.0.1",' \
    '  "default-network-opts": {' \
    '    "bridge": { "com.docker.network.bridge.host_binding_ipv4": "127.0.0.1" }' \
    '  }' \
    '}' >"$scratch/daemon.json"
cmp -s "$scratch/daemon.json" /etc/docker/daemon.json ||
    install -m 0644 "$scratch/daemon.json" /etc/docker/daemon.json

# Debian allows each user 128 inotify instances, and one cluster's node already takes about 55 of
# root's (read on the server, 2026-12-18; prose only), so a second cluster would run out: "too many
# open files" in unrelated pods of either one.
printf 'fs.inotify.max_user_instances = 512\n' >"$scratch/inotify.conf"
cmp -s "$scratch/inotify.conf" /etc/sysctl.d/90-hsl-inotify.conf ||
    install -m 0644 "$scratch/inotify.conf" /etc/sysctl.d/90-hsl-inotify.conf
# Applied on every run, so a run that stopped after the write is repaired too.
sysctl -q -p /etc/sysctl.d/90-hsl-inotify.conf

export DEBIAN_FRONTEND=noninteractive
missing=0
for package in "${docker_packages[@]}"; do
    installed=$(dpkg-query -W -f '${Version}' "${package%%=*}" 2>/dev/null || true)
    test "$installed" = "${package#*=}" || missing=1
done
if test "$missing" = 1; then
    apt-get update -qq
    apt-get install -y -qq --no-install-recommends gpg >/dev/null

    curl -fsSL -o "$scratch/docker.asc" https://download.docker.com/linux/debian/gpg
    # Every primary key in the file, not only the first: apt trusts all of them.
    found=$(gpg --homedir "$scratch" --show-keys --with-colons "$scratch/docker.asc" |
        awk -F: '$1 == "pub" { primary = 1 } $1 == "fpr" && primary { print $10; primary = 0 }')
    test "$found" = "$docker_key_fingerprint" || {
        echo "Docker's apt key has fingerprint '$found', approved is $docker_key_fingerprint" >&2
        exit 1
    }
    install -d -m 0755 /etc/apt/keyrings
    install -m 0644 "$scratch/docker.asc" /etc/apt/keyrings/docker.asc
    printf '%s\n' \
        'Types: deb' \
        'URIs: https://download.docker.com/linux/debian' \
        'Suites: trixie' \
        'Components: stable' \
        'Architectures: amd64' \
        'Signed-By: /etc/apt/keyrings/docker.asc' >/etc/apt/sources.list.d/docker.sources

    apt-get update -qq
    # The hold below would otherwise make apt refuse a bumped pin on the next run.
    apt-get install -y -qq --no-install-recommends --allow-change-held-packages \
        "${docker_packages[@]}" >/dev/null
fi
apt-mark hold "${docker_packages[@]%%=*}" >/dev/null

dockerd --validate --config-file /etc/docker/daemon.json
systemctl enable --quiet --now docker
# Compared with the running daemon rather than with this run, so an earlier run that stopped between
# the write and here is repaired too.
if test /etc/docker/daemon.json -nt /run/docker.pid; then
    systemctl restart docker
fi

if ! echo "$k3d_sha256  /usr/local/bin/k3d" | sha256sum --check --status 2>/dev/null; then
    curl -fsSL -o "$scratch/k3d" "$k3d_url"
    echo "$k3d_sha256  $scratch/k3d" | sha256sum --check --status || {
        echo "the k3d binary's SHA-256 differs from the approved one" >&2
        exit 1
    }
    install -m 0755 "$scratch/k3d" /usr/local/bin/k3d
fi

echo "applied"
