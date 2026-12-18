# The SSH tunnel to the clusters on netcup-hsl: nonprod's console, Kubernetes API and registry and
# prod's Kubernetes API, each on the same loopback port here as there. Source this file after state.fish; it is
# not run. One master connection with a control socket in $cluster_state_dir, so every worktree sees
# the same tunnel and it outlives the command that opened it.
#
# ControlPersist is turned off on this connection: the netcup-hsl block of ~/.ssh/config may set it
# for connection reuse, and a listening forward does not keep such a master alive (with
# ControlPersist=3 it was gone after 12 idle seconds), so the tunnel would end while unused.
#
# Tried: opening it, a second open while it is open, a socket left by a killed master, a port held by
# the paused local cluster (since deleted), closing it, a server reboot (2026-12-09: the old master was
# gone and the next open made a new one). Of the flag page's forward: an open, a second open while it
# answers, an open after the Flipt pod was replaced (restarted), a taken flag page port (refused), two
# closes. Not tried: a dropped network, this machine's sleep.

set -g cluster_host netcup-hsl
# 6550 is nonprod's API (deploy/k3d/cluster.yaml), 6551 prod's (deploy/k3d/cluster-prod.yaml). A
# tunnel opened before 6551 was forwarded lacks it until it is closed and opened again.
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

# Flipt's page has no port outside the cluster, so `open` also leaves a `kubectl port-forward` to it
# running, through the tunnel, and `close` ends it.
set -g cluster_flag_port (read_nonprod_port flag_service_port); or return 1
set -g cluster_flag_url http://127.0.0.1:$cluster_flag_port
set -g cluster_flag_pid_file $cluster_state_dir/flag-forward.pid
set -g cluster_flag_log $cluster_state_dir/flag-forward.log
set -g cluster_flag_listen_limit 30

# The PID file's process, only while it is still that forward: a PID can be given out again.
function _flag_forward_pid
    test -s $cluster_flag_pid_file; or return 1
    set -l pid (cat $cluster_flag_pid_file)
    set -l command_line (ps -o args= -p $pid 2>/dev/null)
    string match -q '*port-forward*svc/flipt*' -- "$command_line"; or return 1
    echo $pid
end

function flag_forward_open
    set -l pid (_flag_forward_pid)
    # A forward stays running, and useless, after its pod was replaced, so ask the page itself.
    if test -n "$pid"; and curl -fsS -o /dev/null --max-time 5 $cluster_flag_url 2>/dev/null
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
    # setsid and no inherited stream, so the forward outlives this command and its terminal.
    setsid kubectl --context $cluster_context -n $cluster_namespace port-forward --address 127.0.0.1 \
        svc/flipt $cluster_flag_port:8080 </dev/null >$cluster_flag_log 2>&1 &
    set -l forward $last_pid
    disown $forward
    echo $forward >$cluster_flag_pid_file
    set -l deadline (math (date +%s) + $cluster_flag_listen_limit)
    while test (date +%s) -lt $deadline; and kill -0 $forward 2>/dev/null
        if test -n "$(ss -H -ltn "sport = :$cluster_flag_port")"
            return 0
        end
        sleep 0.2
    end
    echo "the port-forward to the flag service did not listen on $cluster_flag_port:" >&2
    cat $cluster_flag_log >&2
    flag_forward_close
    return 1
end

function flag_forward_close
    set -l pid (_flag_forward_pid)
    if test -n "$pid"
        kill $pid; or return 1
    end
    test -e $cluster_flag_pid_file; or return 0
    trash-put $cluster_flag_pid_file
end
