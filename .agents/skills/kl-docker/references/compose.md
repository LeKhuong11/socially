# Docker Compose (Compose Specification, `compose.yaml`)

The project's existing Compose files and service names win. Extend them; do not restructure without a reason.

Read this when: writing or editing `compose.yaml`, adding a service, wiring a database or cache with healthchecks, splitting dev and production configuration, or debugging startup order.

## File basics

- **Name the file `compose.yaml`.** `docker-compose.yml` is still read, but `compose.yaml` is the preferred name.
- **Omit the `version:` key.** The Compose Specification does not need it; current Compose ignores it and warns.
- **Set a top-level `name:`** so the project name is stable and not derived from the directory.
- **Validate before committing.** `docker compose config` prints the merged, interpolated result and fails on errors.
- **Use the `docker compose` plugin command** (with a space), not the old `docker-compose` binary, unless the project still pins it.

```yaml
name: shop
services:
  app:
    build: .
    ports:
      - "8080:8080"
    environment:
      DATABASE_URL: postgres://app:${POSTGRES_PASSWORD}@db:5432/app
    depends_on:
      db:
        condition: service_healthy
  db:
    image: postgres:17.2
    environment:
      POSTGRES_USER: app
      POSTGRES_DB: app
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?set POSTGRES_PASSWORD}
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app -d app"]
      interval: 5s
      retries: 10
    volumes:
      - db-data:/var/lib/postgresql/data
volumes:
  db-data:
```

## Services

- **One process role per service.** Application, database, cache, queue worker, and proxy are separate services.
- **Use `image:` for third-party software and `build:` for your own code.** With both, `image:` names the built result.
- **Pin image versions.** `postgres:17.2`, not `postgres:latest`.
- **Reach other services by service name.** Inside the Compose network `db` resolves to the database container; do not use `localhost` to reach another service.
- **Publish only the ports a human or an outside system needs.** Internal services (database, cache) usually need no `ports:`; other services already reach them on the network. Bind to loopback for local-only access: `"127.0.0.1:5432:5432"`.
- **Distinguish the two port numbers.** `"8080:3000"` is host:container. Services talk to the container port.
- **Set `restart:` for long-running services.** `unless-stopped` for typical hosts; omit it in local dev if it hides crashes.
- **Use `init: true`** when the main process does not reap children or forward signals.
- **Use `command:` and `entrypoint:` in exec (list) form** so signals reach the process.

```yaml
services:
  api:
    build:
      context: .
      target: runtime
    restart: unless-stopped
    init: true
    command: ["node", "dist/server.js"]
```

## depends_on and healthchecks

- **`depends_on` alone only orders container start.** It does not wait for the service to be ready. Add `condition: service_healthy` and a healthcheck on the dependency.
- **Define the healthcheck on the dependency** (usually the database), with a command that proves readiness, not just that the process exists.
- **Tune `interval`, `timeout`, `retries`, and `start_period`.** A start period gives slow services time before failures count.
- **Use `condition: service_completed_successfully`** for one-shot jobs such as migrations that must finish before the app starts.
- **Still make the app retry its connection.** Healthchecks reduce start races; they do not remove runtime reconnect needs.

```yaml
services:
  app:
    depends_on:
      db:
        condition: service_healthy
      migrate:
        condition: service_completed_successfully
  db:
    image: postgres:17.2
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app -d app"]
      interval: 5s
      timeout: 3s
      retries: 10
      start_period: 10s
  migrate:
    build: .
    command: ["node", "dist/migrate.js"]
    depends_on:
      db:
        condition: service_healthy
```

Common readiness commands: `pg_isready` for PostgreSQL, `mysqladmin ping` for MySQL/MariaDB, `redis-cli ping` for Redis. Check that the tool exists in the image.

## Profiles

- **Use profiles for optional services.** Tools such as an admin UI, a mail catcher, or a debug container start only when asked.
- **Leave core services without a profile** so `docker compose up` starts the usual stack.
- **Activate with `--profile` or `COMPOSE_PROFILES`.** A service with a profile that is not active is not started.

```yaml
services:
  mailpit:
    image: axllent/mailpit:latest
    profiles: ["tools"]
```

Run with `docker compose --profile tools up`. Pin the image version in real projects.

## Environment and env files

- **Keep secrets out of committed files.** Commit `.env.example` with placeholders; keep the real `.env` in `.gitignore`.
- **Know the two uses of `.env`.** Compose reads `.env` in the project directory for variable substitution in the Compose file (`${VAR}`). To pass values into a container, use `environment:` or `env_file:`.
- **Use `env_file:`** to load a file of `KEY=value` lines into a container. List several files; later ones override earlier ones.
- **Use interpolation with defaults and required checks.** `${PORT:-8080}` supplies a default; `${DATABASE_PASSWORD:?set DATABASE_PASSWORD}` fails fast when unset.
- **Prefer the map form for `environment:`.** It is easier to read and merge than a list of `KEY=value` strings.
- **Do not duplicate values.** Use YAML anchors or a shared `x-` extension block for repeated configuration.
- **Use Compose `secrets:` for sensitive files.** The secret appears as a file under `/run/secrets/<name>` inside the container; images such as PostgreSQL support `*_FILE` variables that read from it.

```yaml
x-app-env: &app-env
  LOG_LEVEL: ${LOG_LEVEL:-info}
  DATABASE_URL: ${DATABASE_URL:?set DATABASE_URL}

services:
  api:
    environment: *app-env
  worker:
    environment: *app-env

secrets:
  db_password:
    file: ./secrets/db_password.txt
```

## Volumes

- **Use named volumes for persistent data.** Database files, uploads, and anything that must survive `docker compose down`.
- **Use bind mounts for source code in development only.** `./src:/app/src` enables live reload; production images contain their code.
- **Declare every named volume under top-level `volumes:`.**
- **Use the long syntax when intent matters.** `type: bind`, `read_only: true`, `bind: { create_host_path: false }`.
- **Mount config read-only.** Append `:ro` (or `read_only: true`) to config and certificate mounts.
- **Protect dependencies from bind-mount shadowing.** Mounting the project root over `/app` hides `node_modules` installed in the image; add an anonymous or named volume for that path, or install dependencies on the host.
- **Mind file ownership on Linux hosts.** Files created by a root container in a bind mount are root-owned on the host. Run the container as the host user (`user: "${UID}:${GID}"`) in dev, or fix ownership. `UID` is an unexported shell variable and `GID` is usually unset, so run `export UID GID=$(id -g)` first or put both in `.env`.
- **Know `down` versus `down -v`.** `down` keeps named volumes; `-v` deletes them and the data.

```yaml
services:
  app:
    volumes:
      - type: bind
        source: ./src
        target: /app/src
      - node-modules:/app/node_modules
volumes:
  node-modules:
```

## Networks

- **Use the default network for a simple project.** Add custom networks only to separate trust zones.
- **Keep databases off public-facing networks.** See `naming-conventions.md` for naming.

## Local development versus production

- **Keep one base `compose.yaml` and add overrides.** The base holds what is common (images, ports inside the network, healthchecks); overrides hold differences.
- **Use `compose.override.yaml` for local development.** Compose merges it automatically with `compose.yaml`. It holds bind mounts, dev ports, debug flags, and dev-only services.
- **Use explicit files for other environments.** `docker compose -f compose.yaml -f compose.prod.yaml up -d`. Later files override earlier ones; lists such as `ports` and `volumes` are merged, scalars are replaced.
- **Check the merged result.** `docker compose -f compose.yaml -f compose.prod.yaml config`.
- **Production overrides pin built images, not build contexts.** Use `image: registry.example.com/shop/api:1.8.2` and no source bind mounts.
- **Do not copy the whole file per environment.** Duplicated files drift.
- **Compose on one host is not an orchestrator.** For multiple hosts, rolling updates, or autoscaling, use the platform the project already runs on instead of stretching Compose.

```yaml
# compose.override.yaml (local development)
services:
  app:
    build:
      target: build
    command: ["npm", "run", "dev"]
    volumes:
      - ./src:/app/src
    ports:
      - "127.0.0.1:3000:3000"
```

```yaml
# compose.prod.yaml
services:
  app:
    image: registry.example.com/shop/api:1.8.2
    restart: unless-stopped
```

## Resource limits and logging

- **Set limits for production services** (`deploy.resources.limits` in current Compose, or `mem_limit` and `cpus` on the service) so one container cannot starve the host.
- **Limit log size.** The default `json-file` driver grows without bound; set `max-size` and `max-file`, or configure a daemon-wide default.

```yaml
services:
  app:
    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "3"
```

## Useful commands

```bash
docker compose config                 # validate and print the merged file
docker compose up -d --build          # start in the background, rebuild images
docker compose ps                     # state and health of each service
docker compose logs -f --tail=100 app # follow recent logs
docker compose exec app sh            # shell in a running container
docker compose run --rm app <cmd>     # one-off container
docker compose down                   # stop and remove containers, keep volumes
```

## Anti-patterns

- `depends_on: [db]` with no healthcheck and an app that crashes if the database is not ready -> `condition: service_healthy`.
- `container_name` everywhere -> remove it.
- Databases published on `0.0.0.0:5432` -> remove `ports:` or bind to `127.0.0.1`.
- Secrets in `environment:` values committed to git -> `.env` not committed, Compose `secrets:`.
- One giant file with dev and production settings mixed -> base file plus overrides.
- `latest` tags in `image:` -> pinned versions.
- Bind-mounting the project root over a directory that holds installed dependencies -> add a volume for that path.
- `version: "3.8"` at the top -> remove it.
- `docker compose down -v` in scripts without confirmation -> deletes data.

## Review checklist

- [ ] `docker compose config` passes with every file combination in use.
- [ ] No `version:` key; a stable top-level `name:` is set.
- [ ] Images pinned; own code uses `build:` in dev and a pinned `image:` in production.
- [ ] Databases and caches have healthchecks; dependents use `condition: service_healthy`.
- [ ] Only needed ports are published; internal services are not exposed on the host.
- [ ] Persistent data is in named volumes; bind mounts are dev-only and config mounts are read-only.
- [ ] `.env` is ignored by git and `.env.example` is committed.
- [ ] Production overrides add restart policy, limits, and log rotation.
- [ ] Optional tools use profiles.

## Sources

- Docker, Compose file reference — https://docs.docker.com/reference/compose-file/
- Docker, Compose startup order — https://docs.docker.com/compose/how-tos/startup-order/
- Docker, Using profiles with Compose — https://docs.docker.com/compose/how-tos/profiles/
- Docker, Merge and override Compose files — https://docs.docker.com/compose/how-tos/multiple-compose-files/
- Docker, Environment variables in Compose — https://docs.docker.com/compose/how-tos/environment-variables/
