# Docker naming conventions (Dockerfile, Compose, registries)

The project's existing names and tags always win. Read the current `compose.yaml`, CI workflow, and registry paths first and match them.

Read this when: naming an image, tag, Compose service, volume, network, or label, or when choosing a tagging scheme for CI.

## Image names

- **Use lowercase only.** Repository names must be lowercase letters, digits, and the separators `.`, `_`, `-`; uppercase is rejected by the registry.
- **Put the registry host first, then namespace, then name.** `registry.example.com/team/app` makes the owner and the source obvious. Docker Hub images omit the host (`team/app`).
- **Name the image after the deployable, not the repository layout.** `shop-api` and `shop-worker` beat `backend1`. One image per deployable process type.
- **Use a hyphen between words.** `order-api`, not `order_api` or `orderApi`. Keep the same word order across all images of one product (`shop-api`, `shop-worker`, `shop-web`).
- **Do not put the tag, environment, or version in the name.** `app-prod` and `app-staging` as separate repositories hide that they should be the same image promoted through environments.
- **Avoid personal namespaces for shared images.** Use an organization or team namespace so ownership survives people leaving.

```text
# Good
registry.example.com/shop/api:1.8.2
registry.example.com/shop/worker:1.8.2
# Avoid
registry.example.com/jdoe/ShopAPI_prod:latest
```

## Tags

- **Tag releases with a semantic version.** `1.8.2` is immutable by convention and can be traced to a git tag. Optionally also publish `1.8` and `1` as moving aliases when consumers want minor or major tracking.
- **Tag CI builds with the git commit SHA.** A short SHA (`sha-3f9a2c1`) gives a unique, traceable tag for every build, including branches and pull requests.
- **Never deploy `latest`.** It is a moving pointer, so two hosts can run different code under the same name. Use it, at most, as a convenience alias for the newest release.
- **Do not reuse a release tag.** If `1.8.2` is wrong, ship `1.8.3`. Re-pushing a tag breaks rollbacks and caches.
- **Use a suffix for variants, not a new repository.** `1.8.2-alpine`, `1.8.2-slim`, `1.8.2-debug`. Keep the suffix order consistent: version first, variant last.
- **Use a branch-style tag for previews only.** `pr-142` or `main` are fine for short-lived environments; delete them on a schedule.
- **Pin by digest when immutability matters.** `image@sha256:<digest>` cannot move. Keep the readable tag next to it in a comment or in the automation that updates it.

```yaml
# Good: release tag for deploys, digest for strict pinning
image: registry.example.com/shop/api:1.8.2
# Strictest: tag plus digest (digest wins; tag is documentation)
image: registry.example.com/shop/api:1.8.2@sha256:<digest>
```

### Base image tags

- **Pin the base image to a specific version.** `node:26-slim`, `python:3.13-slim-bookworm`, `rust:1.85-bookworm`. Name the OS release (`bookworm`) when the distribution matters, so a distro bump is a deliberate change.
- **Keep the same base family across images of one project.** Mixed Alpine and Debian images make behavior differences (musl vs glibc) hard to reason about.
- **Name build stages after their job.** `AS deps`, `AS build`, `AS runtime`, `AS test`. Stage names are lowercase and are what `--target` refers to.

```dockerfile
FROM node:26-slim AS deps
FROM deps AS build
FROM node:26-slim AS runtime
```

## Compose project and service names

- **Set a stable project name.** Use the top-level `name:` key (or `COMPOSE_PROJECT_NAME`) so container, network, and volume prefixes do not depend on the directory name. Project names are lowercase letters, digits, hyphens, and underscores, and start with a letter or digit.
- **Name services by role, not by technology version.** `app`, `api`, `worker`, `db`, `cache`, `proxy`. The service name is also its DNS name on the Compose network, so other services connect to `db`, not to an IP.
- **Use lowercase with hyphens for service names.** `queue-worker` works as a hostname; avoid underscores in names that become hostnames, because some software rejects them.
- **Keep service names identical across files.** The base `compose.yaml` and the override files must use the same keys, or an override silently creates a second service.
- **Do not set `container_name` unless something outside Compose needs it.** A fixed name blocks `--scale` and parallel projects on one host. Let Compose generate `<project>-<service>-<n>`.
- **Name the file `compose.yaml`.** It is the preferred default name; `docker-compose.yml` is still read. Use override files named by purpose: `compose.override.yaml` (loaded automatically for local dev), `compose.prod.yaml`, `compose.ci.yaml`.

```yaml
name: shop
services:
  api:
    image: registry.example.com/shop/api:1.8.2
  worker:
    image: registry.example.com/shop/worker:1.8.2
  db:
    image: postgres:17.2
```

## Volumes

- **Name volumes by what they hold.** `db-data`, `uploads`, `redis-data`. Avoid `data1` or `vol`.
- **Declare named volumes at the top level.** Anonymous volumes are easy to leak and hard to find. A named volume is visible in `docker volume ls` as `<project>_<name>`.
- **Use named volumes for persistent service data and bind mounts for source code in dev.** The names make the difference obvious: `db-data` is state, `./src` is code.
- **Keep one volume per concern.** Do not mix database files and uploads in one volume; they are backed up and wiped on different schedules.
- **Make bind-mount paths relative to the Compose file.** `./config/nginx.conf`, not an absolute path from one developer's machine.
- **Set `external: true` only for volumes created outside the project.** Then the `name:` value is the real volume name and Compose will not create or delete it.

```yaml
services:
  db:
    image: postgres:17.2
    volumes:
      - db-data:/var/lib/postgresql/data
volumes:
  db-data:
```

## Networks

- **Rely on the default network for a simple stack.** Compose creates `<project>_default` and every service reaches the others by service name. Do not add networks you do not need.
- **Name custom networks by trust zone or purpose.** `frontend`, `backend`, `monitoring`. Put only the services that must talk to each other on a shared network.
- **Keep the database off the edge network.** The reverse proxy joins `frontend`; the database joins only `backend`.
- **Use `internal: true` for networks that must not reach the internet.**
- **Use network aliases only when a service needs a second DNS name.** Otherwise the service name is enough.

```yaml
services:
  proxy:
    networks: [frontend]
  api:
    networks: [frontend, backend]
  db:
    networks: [backend]
networks:
  frontend:
  backend:
    internal: true
```

## Environment variables and files

- **Use UPPER_SNAKE_CASE for environment variables.** `DATABASE_URL`, `REDIS_HOST`. Group with a shared prefix per component (`DB_HOST`, `DB_PORT`).
- **Name env files by environment.** `.env` for local defaults (not committed), `.env.example` committed as the template, `.env.ci` or `.env.prod` only when they hold no secrets.
- **Use the same variable names in every environment.** Only the values change.
- **Prefix build arguments by purpose.** `APP_VERSION`, `GIT_SHA`. Do not pass secrets as `ARG`.

## Labels

- **Use the OCI annotation keys for image metadata.** They are the shared vocabulary that registries and tools understand: `org.opencontainers.image.source`, `.version`, `.revision`, `.created`, `.title`, `.description`, `.licenses`.
- **Use reverse-DNS names for your own labels.** `com.example.team`, `com.example.tier`. Own the domain you use, so keys never collide with other tools.
- **Use lowercase letters, digits, dots, and hyphens in label keys.** Start and end with a letter or digit, and do not use consecutive separators.
- **Do not store secrets or large values in labels.** Labels are visible to anyone who can inspect the image or container.
- **Set the source label so the registry links an image back to its repository.**

```dockerfile
ARG GIT_SHA
ARG APP_VERSION
LABEL org.opencontainers.image.source="https://github.com/example/shop" \
      org.opencontainers.image.version="${APP_VERSION}" \
      org.opencontainers.image.revision="${GIT_SHA}"
```

```yaml
services:
  api:
    labels:
      com.example.team: "payments"
```

## Anti-patterns

- `app:latest` in a deploy manifest -> pin a release tag or digest.
- Environment baked into the name (`api-prod`) -> one image, promoted across environments.
- Uppercase or underscores in repository names -> lowercase with hyphens.
- Reusing a release tag after a hotfix -> publish a new patch version.
- `container_name: api` on every service -> remove it and let Compose name containers.
- Anonymous `volumes: - /var/lib/data` -> declare a named volume.
- Custom labels without a reverse-DNS prefix (`team=payments`) -> `com.example.team`.
- Different service names in the base file and override file -> keep keys identical.

## Review checklist

- [ ] Image names are lowercase, hyphenated, and include registry and namespace.
- [ ] Release images carry a semantic version; CI images carry the commit SHA.
- [ ] No deploy manifest references `latest`.
- [ ] Base images are pinned to a version (and OS release where relevant).
- [ ] Build stages have role names (`deps`, `build`, `runtime`).
- [ ] Compose has a stable `name:` and role-based service names.
- [ ] No unnecessary `container_name`.
- [ ] Persistent data uses named volumes with descriptive names.
- [ ] Networks exist only where isolation is needed; the database is not on the edge network.
- [ ] Images carry OCI source, version, and revision labels; custom labels use reverse-DNS keys.
- [ ] Env var names are UPPER_SNAKE_CASE and identical across environments.

## Sources

- Docker, Dockerfile best practices — https://docs.docker.com/build/building/best-practices/
- Docker, Compose file reference — https://docs.docker.com/reference/compose-file/
- Open Container Initiative, Image annotations — https://github.com/opencontainers/image-spec/blob/main/annotations.md
- Docker, Docker object labels — https://docs.docker.com/engine/manage-resources/labels/
