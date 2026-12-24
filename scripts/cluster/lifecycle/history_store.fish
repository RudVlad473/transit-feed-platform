# The history store's keys, two Secrets: seaweedfs-credentials is the admin's, which SeaweedFS, the
# processor and the upkeep read; history-reader-credentials is the identity `history-reader`'s
# (deploy/base/seaweedfs/s3.json), which SeaweedFS and the history reader read. Made before the store
# starts, so no key is ever in a manifest or a release. Source this file; it is not run.
#
# Tried: a create of the admin's Secret in hsl-prod; on nonprod, a run beside the admin's alone,
# which made the reader's and left the admin's as it was, and a run over both, which left both; a
# context that does not exist, which ends with status 1. Never run for the reader's in hsl-prod.

# Each Secret is made once, with keys of its own, piped to kubectl, so none is printed or shows in a
# process's arguments.
# Usage: create_history_credentials <context> <namespace>
function create_history_credentials --argument-names context namespace
    for name in seaweedfs-credentials history-reader-credentials
        set -l found (kubectl --context $context -n $namespace get secret $name --ignore-not-found -o name); or return 1
        test -z "$found"; or continue
        set -l access_key (openssl rand -hex 20); or return 1
        set -l secret_key (openssl rand -hex 20); or return 1
        printf 'AWS_ACCESS_KEY_ID=%s\nAWS_SECRET_ACCESS_KEY=%s\n' $access_key $secret_key |
            kubectl --context $context -n $namespace create secret generic $name --from-env-file=/dev/stdin
        or return 1
    end
    # Not the status of the last test: a Secret that was already there is no failure.
    return 0
end
