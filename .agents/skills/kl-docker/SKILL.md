---
name: kl-docker
description: Conventions, simple patterns, checks, and review points for Dockerfiles and Docker Compose - multi-stage builds, pinned base images, non-root users, layer caching, healthchecks, and secrets. Use when the project has a Dockerfile, compose.yaml, or container-based CI.
user-invocable: true
category: stack
---

# Docker

## Detect first

- Read the existing `Dockerfile`, `compose.yaml` / `docker-compose.yml`,
  `.dockerignore`, and CI build steps. Keep the same base image family and tags.
- The project's existing conventions win over this skill when they differ.

## Conventions

- Pin base images to a specific version (`node:26-slim`), never `latest`.
- Multi-stage builds: build in one stage, copy only artifacts into a runtime stage.
- Copy dependency manifests and install before copying the source, so code
  changes do not invalidate the dependency layer.
- Keep `.dockerignore` up to date: `.git`, `node_modules`, `vendor`, `target`,
  `.env*`, build output, logs.
- Run as a non-root user (`USER node`, `USER www-data`, or a created user).
- Exec-form `CMD` / `ENTRYPOINT` (`["node", "server.js"]`) so signals reach the app.
- One process per container; use Compose for app + database + cache.
- Name services by role (`app`, `db`, `redis`); use `depends_on` with
  `condition: service_healthy` and healthchecks for databases.
- Named volumes for database data; bind mounts for source code in dev only.
- **Secrets:** never `COPY .env` or put secrets in `ENV`/`ARG`. Use runtime env
  vars, Compose `secrets`, or `RUN --mount=type=secret` at build time.
- Load config from `.env` (not committed) with an `.env.example` in git.

## Simple by default

Start with a two-stage Dockerfile and a small `compose.yaml`. Add a pattern
only when the project needs it: cache mounts when builds are slow, a `test`
stage when tests need the toolchain, profiles for optional tools, read-only
filesystems when the app is known not to write outside `/tmp` and its volumes.
Do not add orchestration, custom entrypoint frameworks, or extra networks to a
single-host app that runs fine without them.

```dockerfile
# syntax=docker/dockerfile:1
FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:26-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
USER node
CMD ["node", "dist/server.js"]
```

## Testing and checks

```bash
docker build -t app:test .
docker run --rm app:test <smoke command>
docker compose config          # validate compose file
hadolint Dockerfile            # when available
```

Build the image and run it at least once; a green build alone does not prove
the container starts. See `references/ci-and-testing.md` for CI, caching, and
smoke tests.

## Review checklist

- [ ] Base images pinned; no `latest`.
- [ ] Multi-stage build; runtime image has no compilers or dev dependencies.
- [ ] Runs as non-root.
- [ ] No secrets in the image, build args, or committed env files.
- [ ] `.dockerignore` excludes VCS, dependencies, env files, and build output.
- [ ] Dependency layer is cached before source copy.
- [ ] Healthcheck present for long-running services.
- [ ] Ports, volumes, and env vars documented.

## Common pitfalls

- `COPY . .` before installing dependencies -> slow rebuilds.
- Shell-form `CMD` -> app does not receive `SIGTERM` and is killed after timeout.
- Alpine + native modules (glibc vs musl) build failures; use a slim Debian base.
- Files created by the container as root in bind mounts on Linux hosts.
- `depends_on` without a healthcheck -> app starts before the database is ready.
- Published database ports on `0.0.0.0` -> bind to loopback or do not publish.

## References

Read only the file that matches the current work.

- `references/naming-conventions.md` — read when naming images, tags, services, volumes, networks, or labels.
- `references/dockerfile-patterns.md` — read when writing or changing a Dockerfile: multi-stage builds, base images, caching, `.dockerignore`, `ENTRYPOINT` vs `CMD`.
- `references/compose.md` — read when editing `compose.yaml`: services, healthchecks, profiles, env files, volumes, or dev and production overrides.
- `references/security-hardening.md` — read when handling non-root users, read-only filesystems, capabilities, secrets, scanning, or minimal images.
- `references/ci-and-testing.md` — read when adding Docker to CI: buildx cache, hadolint, image tests, smoke tests, or size checks.
