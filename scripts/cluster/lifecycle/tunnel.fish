# The SSH tunnel to the clusters on netcup-hsl: nonprod's console, Kubernetes API and registry and
# prod's Kubernetes API, each on the same loopback port here as there. Source this file after state.fish; it is
# not run. One master connection with a control socket in $cluster_state_dir, so every worktree sees
# the same tunnel and it outlives the command that opened it.
#
# ControlPersist is turned off on this connection: the netcup-hsl block of ~/.ssh/config may set it
# for connection reuse, and a listening forward does not keep such a master alive (with
# ControlPersist=3 it was gone after 12 idle seconds), so the tunnel would end while unused.
#
# Tried: opening it, a second open while it is open, a socket left by a killed master, a taken port
# (refused), closing it, a server reboot (2026-12-09: the old master was gone and the next open made a
# new one). Of the flag page's forward: an open, a second open while it answers, an open after the
# forward was killed, a taken flag page port (refused), a forward that cannot start, two closes. Not
# tried: a dropped network, this machine's sleep.

set -g cluster_host netcup-hsl
# 6550 is nonprod's API (deploy/server/k3d/cluster.yaml), 6551 prod's (deploy/server/k3d/cluster-prod.yaml).
set -g cluster_tunnel_ports $cluster_console_port 6550 6551 5111
set -g cluster_tunnel_socket $cluster_state_dir/tunnel.sock

function tunnel_is_open
    ssh -S $cluster_tunnel_socket -O check $cluster_host 2>/dev/null
end

function tunnel_open
    if tunnel_is_open
        echo "      tunnel already open"
        return 0
    end
    if test -e $cluster_tunnel_socket
        trash-put $cluster_tunnel_socket; or return 1
    end
    set -l forwards
    for port in $cluster_tunnel_ports
        # The bind address is written out: without it ssh follows GatewayPorts from the user's
        # config, which can open the port, the anonymous registry included, on every interface.
        set -a forwards -L 127.0.0.1:$port:127.0.0.1:$port
    end
    # ExitOnForwardFailure: a taken port fails here, so no command talks to whatever holds it.
    ssh -fN -M -S $cluster_tunnel_socket \
        -o ControlPersist=no -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -o Compression=yes \
        $forwards $cluster_host
    or begin
        echo "cannot open the tunnel to $cluster_host" >&2
        echo "for 'Address already in use' above, stop what holds that port; else check: ssh $cluster_host true" >&2
        return 1
    end
    echo "      tunnel open on 127.0.0.1: $cluster_tunnel_ports"
end

function tunnel_close
    tunnel_is_open; or return 0
    ssh -S $cluster_tunnel_socket -O exit $cluster_host
end

# Flipt's page has no port outside the cluster, so `open` also leaves a `kubectl port-forward` to it
# running, through the tunnel, and `close` ends it.
set -g cluster_flag_port (read_nonprod_port flag_service_port); or return 1
set -g cluster_flag_url http://127.0.0.1:$cluster_flag_port
# The forward is a transient unit of the user's systemd, so it outlives this command and its terminal,
# and every worktree sees the same one. Its output: journalctl --user -u hsl-flag-forward
set -g cluster_flag_unit hsl-flag-forward
set -g cluster_flag_listen_limit 30

function flag_forward_open
    # A forward stays running, and useless, after its pod was replaced, so ask the page itself.
    if systemctl --user is-active -q $cluster_flag_unit; and curl -fsS -o /dev/null --max-time 5 $cluster_flag_url 2>/dev/null
        echo "      flag page forward already open"
        return 0
    end
    flag_forward_close; or return 1
    set -l listening (ss -H -ltnp "sport = :$cluster_flag_port")
    if test -n "$listening"
        echo "local port $cluster_flag_port is in use; the flag page would be whatever holds it" >&2
        printf '%s\n' $listening >&2
        echo "stop what holds it, then run the command again" >&2
        return 1
    end
    # The unit does not get this shell's environment: kubectl goes by its full path, and a KUBECONFIG is handed on.
    set -l environment
    set -q KUBECONFIG; and set environment --setenv=KUBECONFIG=(string join : -- $KUBECONFIG)
    systemd-run --user --quiet --collect --unit=$cluster_flag_unit $environment -- (command -s kubectl) \
        --context $cluster_context -n $cluster_namespace port-forward --address 127.0.0.1 \
        svc/flipt $cluster_flag_port:8080; or return 1
    set -l deadline (math (date +%s) + $cluster_flag_listen_limit)
    while test (date +%s) -lt $deadline; and systemctl --user is-active -q $cluster_flag_unit
        if test -n "$(ss -H -ltn "sport = :$cluster_flag_port")"
            return 0
        end
        sleep 0.2
    end
    echo "the port-forward to the flag service did not listen on $cluster_flag_port:" >&2
    journalctl --user -u $cluster_flag_unit -n 20 --no-pager >&2
    flag_forward_close
    return 1
end

function flag_forward_close
    # With no user bus systemctl prints no state and its reason: the forward may still run.
    switch "$(systemctl --user is-active $cluster_flag_unit)"
        case inactive failed unknown
            return 0
        case ''
            return 1
    end
    systemctl --user stop $cluster_flag_unit
end
