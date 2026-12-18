# The history store's keys, the Secret seaweedfs-credentials, which SeaweedFS and its clients read.
# nonprod's deploy and prod's bootstrap make it, each in its own cluster, before the store starts, so
# no key is ever in a manifest or a release. Source this file; it is not run.
#
# Tried: a create in hsl-prod, and a run over an existing Secret, which left it alone.

# Keys made once and piped to kubectl, so none is printed or shows in a process's arguments.
# Usage: create_history_credentials <context> <namespace>
function create_history_credentials --argument-names context namespace
    set -l found (kubectl --context $context -n $namespace get secret seaweedfs-credentials --ignore-not-found -o name); or return 1
    test -z "$found"; or return 0
    set -l access_key (openssl rand -hex 20); or return 1
    set -l secret_key (openssl rand -hex 20); or return 1
    printf 'AWS_ACCESS_KEY_ID=%s\nAWS_SECRET_ACCESS_KEY=%s\n' $access_key $secret_key |
        kubectl --context $context -n $namespace create secret generic seaweedfs-credentials --from-env-file=/dev/stdin
end
