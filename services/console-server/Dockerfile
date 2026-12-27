# The build context is the repository root:
#   docker build -f services/console-server/Dockerfile -t console-server:dev .
# The console's page is not in this image and the server serves none: Vercel does (docs/adr/tech/0030).

FROM eclipse-temurin:21-jdk-jammy@sha256:b2711c65970c1227197c29c46e669bfdbb137524e9da0e664703a140ec25a040 AS build
WORKDIR /workspace
COPY shared/configs/java/ shared/configs/java/
COPY schemas/ schemas/
COPY shared/libs/event-log/java/ shared/libs/event-log/java/
COPY services/console-server/ services/console-server/
RUN shared/configs/java/gradlew -p shared/configs/java :console-server:bootJar -x test --no-daemon

FROM eclipse-temurin:21-jre-jammy@sha256:a8bff88f760e87e0c8844f8461f807c203fd5e8f78c951c843024647e965eaf5
# CVE-2026-136270 is fixed from Ubuntu's glibc 2.35-0ubuntu3.19 on, which neither this digest nor the
# tag's newest one holds (read 2026-12-10). The pin (USN-9923-1) was adopted before the 7-day age:
# docs/engineering-practices/SECURITY.md, "Adopting a new version".
# TODO: .planning/todos/pending/2026-12-10-remove-the-image-package-upgrades-once-the-bases-have-them.md - remove this layer when a base image with the pinned glibc or newer is pinned.
RUN apt-get update \
    && apt-get install -y --no-install-recommends --only-upgrade \
        libc6=2.35-0ubuntu3.20 libc-bin=2.35-0ubuntu3.20 locales=2.35-0ubuntu3.20 \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /workspace/services/console-server/build/libs/console-server-0.0.1-SNAPSHOT.jar /app/console-server.jar
USER 10001:10001
EXPOSE 8080
# A JVM that ran out of heap may have lost a thread of its own and still answer its probes, so it
# exits and is restarted.
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=60", "-XX:+ExitOnOutOfMemoryError", "-jar", "/app/console-server.jar"]
