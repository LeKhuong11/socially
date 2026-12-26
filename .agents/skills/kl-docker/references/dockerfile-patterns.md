# Dockerfile patterns (BuildKit, multi-stage)

The project's existing Dockerfiles, base image family, and tags win over this file. Match them unless the task is to change them.

Read this when: writing or editing a Dockerfile, choosing a base image, fixing slow rebuilds, shrinking an image, or deciding between `ENTRYPOINT` and `CMD`.

## Start of every Dockerfile

- **Add the syntax directive.** `# syntax=docker/dockerfile:1` opts into the current stable Dockerfile frontend, which gives access to `RUN --mount`, heredocs, and other BuildKit features.
- **Use BuildKit.** It is the default builder in current Docker; do not rely on legacy-builder behavior.
- **Set `WORKDIR` explicitly.** Never `cd` inside `RUN`; `WORKDIR` creates the directory and applies to later instructions.
- **Keep one concern per stage.** A stage that installs dependencies, a stage that builds, a stage that runs.

## Multi-stage builds

- **Build in one stage, run in another.** The runtime stage copies only the artifacts, so compilers, dev dependencies, and sources never ship.
- **Name the stages.** `AS deps`, `AS build`, `AS runtime`. Names let you use `--target` and `COPY --from=build`.
- **Copy from a stage, not from the build context, for artifacts.** `COPY --from=build /app/dist ./dist`.
- **Add a `test` stage when tests need the build toolchain.** CI builds `--target test`; production builds the default last stage.

### Node.js

```dockerfile
# syntax=docker/dockerfile:1
FROM node:26-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

FROM deps AS build
COPY . .
RUN npm run build

FROM node:26-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev
COPY --from=build /app/dist ./dist
USER node
CMD ["node", "dist/server.js"]
```

### PHP (Laravel)

```dockerfile
# syntax=docker/dockerfile:1
FROM composer:2 AS vendor
WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --prefer-dist --no-progress

FROM php:8.3-fpm-bookworm AS runtime
WORKDIR /var/www/html
COPY --from=vendor /app/vendor ./vendor
COPY . .
COPY --chown=www-data:www-data storage ./storage
USER www-data
```

The platform check runs in the final image; if `composer install` fails in `composer:2` because PHP extensions are missing there, add `--ignore-platform-reqs` to that stage only. Install frontend assets in a separate Node stage and copy `public/build` into the runtime stage. Run `composer dump-autoload --optimize` after copying the full source if the project relies on it.

### Rust

```dockerfile
# syntax=docker/dockerfile:1
FROM rust:1.85-bookworm AS build
WORKDIR /src
COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/src/target \
    cargo build --release && cp target/release/app /app

FROM gcr.io/distroless/cc-debian12:nonroot
COPY --from=build /app /app
ENTRYPOINT ["/app"]
```

The cache mount keeps `target/` out of the image layer, so copy the binary out inside the same `RUN`. Use a fully static target (musl) with `scratch` only when the binary has no glibc dependency.

Use an edition-2024 crate with Rust 1.85 or newer, and match the version in `rust-toolchain.toml`.

### Go and other compiled languages

Build in a toolchain image with `CGO_ENABLED=0` for a static binary, then copy it into `scratch` or a distroless image. Add CA certificates and timezone data if the program needs them.

## Base image choice

- **Pin to a version.** `node:26-slim`, never `node:latest` or a bare `node`. A floating tag changes under you between builds.
- **Pin by digest for the strictest reproducibility** and let an update bot bump it. Keep a readable tag alongside.
- **Prefer official images** from Docker Official Images or the language vendor, and check that they are maintained.
- **Choose by need, in this order of simplicity:**
  - `-slim` Debian images: default choice; glibc, small, few surprises.
  - Alpine: smallest, but musl libc. Native modules, some Python wheels, and DNS edge cases can break. Use only when the stack is known to work on it.
  - Distroless: no shell or package manager; good for static or well-understood runtimes. Debug with an ephemeral debug container or a `debug` variant.
  - `scratch`: only for fully static binaries.
- **Match the build and runtime libc.** Build on Debian, run on Debian (or distroless built from Debian). Do not build with glibc and run on Alpine.
- **Keep the same OS release across stages** (`bookworm` in both) so shared libraries line up.

## Layer caching

- **Order instructions from least to most frequently changed.** Base image, system packages, dependency manifest and install, then source, then build.
- **Copy manifests before source.** `COPY package.json package-lock.json ./` then install, then `COPY . .`. A code change then reuses the dependency layer.
- **Use cache mounts for package managers.** `RUN --mount=type=cache,target=/root/.npm npm ci` speeds repeated builds without storing the cache in the image.
- **Use bind mounts for files needed only during a step.** `RUN --mount=type=bind,source=requirements.txt,target=requirements.txt pip install -r requirements.txt` avoids a `COPY` layer.
- **Merge `apt-get update` and `install` in one `RUN`** so a stale package index is never cached on its own, and clean the lists in the same layer.
- **Do not put volatile values early.** A build arg like a timestamp or commit SHA placed before the install step invalidates every layer after it. Add such `ARG`s late.
- **Delete in the layer that created the files.** Removing files in a later `RUN` does not shrink the image; the earlier layer still holds them.

```dockerfile
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*
```

- **Pin package versions only when you need reproducibility.** Exact apt versions break when the archive moves on; prefer a pinned base image plus regular rebuilds.

## .dockerignore

- **Always have one.** Without it, `COPY . .` sends the whole directory, including `.git`, as build context and busts the cache on unrelated changes.
- **Exclude VCS, dependencies, secrets, and build output.**

```text
.git
.gitignore
node_modules
vendor
target
dist
build
*.log
.env
.env.*
!.env.example
Dockerfile
compose*.yaml
.idea
.vscode
```

- **Re-include with `!` sparingly.** Keep the file readable.
- **Keep it per Dockerfile when needed.** `Dockerfile.dev.dockerignore` next to `Dockerfile.dev` is supported by BuildKit.
- **Treat it as a security control.** Excluding `.env` and key files keeps them out of the build context and out of any image that copies broadly.

## ENTRYPOINT and CMD

- **Use exec form.** `CMD ["node", "server.js"]`. Shell form (`CMD node server.js`) wraps the app in `/bin/sh -c`, so `SIGTERM` reaches the shell, not the app, and `docker stop` waits for the kill timeout.
- **Use `CMD` for the default command.** Easy for users to override: `docker run image npm test`.
- **Use `ENTRYPOINT` when the image is a single tool** and arguments are the variable part: `ENTRYPOINT ["/app"]`, `CMD ["--help"]`.
- **Combine them as executable plus default args.** `ENTRYPOINT` is the program, `CMD` the default arguments.
- **Use an entrypoint script for setup, then `exec`.** The script must end with `exec "$@"` so the real process becomes PID 1 and receives signals.
- **Handle PID 1 duties when the app does not.** Use `docker run --init` or Compose `init: true` so zombie processes are reaped and signals forwarded.
- **Make the application shut down on `SIGTERM`.** Set `STOPSIGNAL` only when the app expects a different signal.

```sh
#!/bin/sh
set -e
# Run migrations or wait for a dependency, then hand over to the app.
exec "$@"
```

## Other instructions

- **Prefer `COPY` over `ADD`.** Use `ADD` only for local tar extraction or when fetching a remote file with a checksum (`ADD --checksum=...`).
- **Use `COPY --chown=user:group`** instead of a separate `chown` layer that duplicates the files.
- **Use `ARG` for build-time values, `ENV` for runtime values.** `ARG` values do not persist in the final image config as env, but they do appear in build history, so never pass secrets that way.
- **Use `EXPOSE` as documentation** of the listening port; it does not publish anything.
- **Add a `HEALTHCHECK`** for long-running services, with a lightweight command that exists in the image (`wget`, `curl`, or the app's own binary). Do not add one to an image that has no suitable tool, and do not depend on tools missing from slim or distroless images.
- **Use heredocs for multi-line scripts** (`RUN <<EOF ... EOF`) instead of long `&&` chains when the frontend supports them.
- **Use `SHELL ["/bin/bash", "-o", "pipefail", "-c"]`** when a `RUN` line uses pipes, so a failing first command fails the build.
- **Set a non-root `USER` before `CMD`.** Details in `security-hardening.md`.

## Image size

- **Ship only the runtime.** Multi-stage output beats any amount of cleanup.
- **Use `--no-install-recommends`** with apt and `--no-cache` with apk.
- **Copy only needed files** from the build stage, not the whole workdir.
- **Check the result.** `docker history <image>` and `docker image ls` show which layers are large.

## Anti-patterns

- `FROM ubuntu:latest` or `node` without a tag -> pin a version.
- `COPY . .` before installing dependencies -> manifests first.
- `RUN apt-get update` on its own line -> merge with `install` and clean up.
- `CMD npm start` (shell form) -> `CMD ["node", "server.js"]` and let the app handle signals.
- Compiler toolchain in the runtime image -> multi-stage build.
- `rm -rf` in a later layer to shrink the image -> avoid creating the files in the first place, or delete in the same `RUN`.
- Secrets in `ARG`, `ENV`, or `COPY .env` -> secret mounts at build time, env or secrets at run time.
- Running as root by default -> add `USER`.
- Using `ADD` for plain file copies -> `COPY`.
- A custom init script without `exec "$@"` -> the app never sees signals.

## Review checklist

- [ ] `# syntax=docker/dockerfile:1` is the first line.
- [ ] Base images are pinned; build and runtime share a libc.
- [ ] Multi-stage build with named stages; the runtime stage has no toolchain.
- [ ] Manifests are copied and dependencies installed before the source copy.
- [ ] Cache mounts are used for package managers; no cache left in layers.
- [ ] `.dockerignore` exists and excludes `.git`, dependencies, env files, and build output.
- [ ] `CMD` and `ENTRYPOINT` use exec form; entrypoint scripts end with `exec "$@"`.
- [ ] `USER` is non-root before the final command.
- [ ] Healthcheck present for services and uses a tool that exists in the image.
- [ ] No secrets in `ARG`, `ENV`, or copied files.

## Sources

- Docker, Dockerfile best practices — https://docs.docker.com/build/building/best-practices/
- Docker, Multi-stage builds — https://docs.docker.com/build/building/multi-stage/
- Docker, Build cache — https://docs.docker.com/build/cache/
- Docker, Dockerfile reference — https://docs.docker.com/reference/dockerfile/
- hadolint rules — https://github.com/hadolint/hadolint
