# Import the first-party images into the cluster. Source this file; it is not run. The working
# directory is the repository root.

# Import only the images that changed since the last import: the import copies a tarball into the
# node (75 s for the four first-party images, measured 2026-12-06), and an unchanged image needs neither that nor a pod restart. A
# `:dev` tag is the same name for a rebuilt image, so applying the manifests alone does not move a
# running pod onto it; the caller restarts the deployments of the images named in $changed_images,
# which this sets. The image id Docker reports (a manifest digest) is not the id the node reports (a
# config digest), so the id imported last is recorded in build/imported-image-ids, and an image
# counts as unchanged only when its id still equals the record and the node still holds it, which a
# recreated cluster does not.
function import_changed_images
    set -l node k3d-hsl-server-0
    set -l record build/imported-image-ids
    set -l images hfp-feed-ingest:dev refinement-processor:dev console-server:dev console-client:dev mosquitto:dev
    set -g changed_images
    set -l current_ids
    for image in $images
        set -l local_id (docker image inspect $image --format '{{.Id}}')
        set -a current_ids "$image $local_id"
        set -l recorded_id
        test -f $record; and set recorded_id (awk -v image=$image '$1 == image {print $2}' $record)
        if test "$local_id" = "$recorded_id"; and docker exec $node crictl inspecti $image >/dev/null 2>&1
            echo "      $image: unchanged since the last import, not imported"
        else
            set -a changed_images $image
        end
    end
    if test (count $changed_images) -gt 0
        echo "      importing: $changed_images"
        k3d image import $changed_images -c hsl; or return 1
    end
    mkdir -p build; and printf '%s\n' $current_ids >$record
end
