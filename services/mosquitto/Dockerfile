# The broker of nonprod's services stage. The build context is the repository root:
#   docker build -f services/mosquitto/Dockerfile -t mosquitto:dev .
# The package upgrades fix the HIGH findings of the pinned base. Alpine serves only the newest revision, so busybox
# r35 replaced r32 on the day it was built (user decision 2026-12-17).
# TODO: .planning/todos/pending/2026-12-04-remove-the-broker-image-package-upgrades-once-the-base-has-them.md - remove them when a base image with those versions or newer is pinned.
FROM eclipse-mosquitto:2.0.23@sha256:6a332cc7a8dbe011cbc076180cbb76b37c6f0f55809682ea08e7980ef0112ad9

# apk goes after the upgrade: a runtime image has no package installer. /lib/apk stays, so trivy can
# still read the package database.
RUN apk add --no-cache --upgrade \
        busybox=1.37.0-r35 busybox-binsh=1.37.0-r35 ssl_client=1.37.0-r35 \
        libcrypto3=3.5.10-r0 libssl3=3.5.10-r0 \
    && rm /sbin/apk
USER 10001:10001
