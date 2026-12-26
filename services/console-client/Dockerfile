# console-client: the built browser assets and nothing else. The build context is the repository
# root, like the other images (scripts/cluster/deploy/build_images.fish):
#   docker build -f services/console-client/Dockerfile -t console-client:dev .
# The image holds no server and no configuration. The console-server pod runs it as an init
# container that copies /dist into a shared volume, which console-server serves.
# Both bases carry tag and digest (scripts/checks/check_image_digests.py).

FROM node:24-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS build
# corepack installs the pnpm version named by the packageManager field of package.json.
RUN corepack enable
WORKDIR /workspace
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY shared/configs/typescript/ shared/configs/typescript/
COPY services/console-client/package.json services/console-client/
# The filter takes the console and the workspace packages it depends on; tests/browser is not in
# the build context (.dockerignore).
RUN pnpm install --frozen-lockfile --filter 'console-client...'
COPY services/console-client/ services/console-client/
# vite.config.ts reads the project-wide settings from ../../project.toml.
COPY project.toml ./
WORKDIR /workspace/services/console-client
# Empty: console-server hosts this page, so it asks its own origin (vite.config.ts).
RUN CONSOLE_API_ORIGIN="" pnpm run build

FROM busybox:1.37@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
COPY --from=build /workspace/services/console-client/dist /dist
USER 10001:10001
CMD ["cp", "-r", "/dist/.", "/target/"]
