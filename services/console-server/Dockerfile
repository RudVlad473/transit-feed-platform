# The build context is the repository root:
#   docker build -f services/console-server/Dockerfile -t console-server:dev .
# The browser assets are not in this image: the manifest mounts them at platform.client-assets-dir.

FROM eclipse-temurin:21-jdk-jammy@sha256:b2711c65970c1227197c29c46e669bfdbb137524e9da0e664703a140ec25a040 AS build
WORKDIR /workspace
COPY gradlew ./
COPY gradle/ gradle/
COPY schemas/ schemas/
COPY services/console-server/ services/console-server/
# The repository's settings also name the end-to-end test project, whose sources are not copied.
RUN printf '%s\n' \
    'rootProject.name = "transit-feed-platform"' \
    'include("console-server")' \
    'project(":console-server").projectDir = file("services/console-server")' \
    > settings.gradle.kts \
    && ./gradlew :console-server:bootJar -x test --no-daemon

FROM eclipse-temurin:21-jre-jammy@sha256:a8bff88f760e87e0c8844f8461f807c203fd5e8f78c951c843024647e965eaf5
RUN groupadd --system --gid 10001 console \
    && useradd --system --uid 10001 --gid console --no-create-home --shell /usr/sbin/nologin console
COPY --from=build /workspace/services/console-server/build/libs/console-server-0.0.1-SNAPSHOT.jar /app/console-server.jar
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=60", "-jar", "/app/console-server.jar"]
