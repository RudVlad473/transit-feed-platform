# The SSH tunnel to the nonprod cluster on netcup-hsl: the console, the Kubernetes API and the
# registry, each on the same loopback port here as there. Source this file after state.fish; it is
# not run. One master connection with a control socket in $cluster_state_dir, so every worktree sees
# the same tunnel and it outlives the command that opened it.
#
# ControlPersist is turned off on this connection: the netcup-hsl block of ~/.ssh/config may set it
# for connection reuse, and a listening forward does not keep such a master alive (with
# ControlPersist=3 it was gone after 12 idle seconds), so the tunnel would end while unused.
#
# Tried: opening it, a second open while it is open, a socket left by a killed master, a port held by
# the paused local cluster (since deleted), closing it, a server reboot (2026-12-09: the old master was
# gone and the next open made a new one). Not tried: a dropped network, this machine's sleep.

set -g cluster_host netcup-hsl
set -g cluster_tunnel_ports $cluster_console_port 6550 5111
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
        set -l listening (ss -H -ltnp "sport = :$port")
        if test -n "$listening"
            set -l container (docker ps --filter publish=$port --format '{{.Names}}' 2>/dev/null)
            echo "local port $port is in use; the commands would talk to whatever holds it" >&2
            echo "container: $container" >&2
            printf '%s\n' $listening >&2
            echo "stop what holds it, then run the command again" >&2
            return 1
        end
        # The bind address is written out: without it ssh follows GatewayPorts from the user's
        # config, which can open the port, the anonymous registry included, on every interface.
        set -a forwards -L 127.0.0.1:$port:127.0.0.1:$port
    end
    ssh -fN -M -S $cluster_tunnel_socket \
        -o ControlPersist=no -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -o Compression=yes \
        $forwards $cluster_host
    or begin
        echo "cannot open the tunnel to $cluster_host; check: ssh $cluster_host true" >&2
        return 1
    end
    echo "      tunnel open on 127.0.0.1: $cluster_tunnel_ports"
end

function tunnel_close
    tunnel_is_open; or return 0
    ssh -S $cluster_tunnel_socket -O exit $cluster_host
end
