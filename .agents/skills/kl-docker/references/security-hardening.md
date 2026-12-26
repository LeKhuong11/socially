# Container security hardening (Docker Engine, Compose)

The project's existing security setup and platform policy win. Tighten step by step and test after each change; do not break a working service to reach a perfect score.

Read this when: adding a `USER`, locking down a container's runtime settings, handling secrets, choosing a minimal base image, or setting up image scanning.

## Threat model in one paragraph

A container shares the host kernel. A bug in your app, a vulnerable dependency, or a leaked secret lets an attacker run code inside the container; the goal of hardening is to limit what that code can read, write, and call. Root inside a container is not the same as host root, but it is closer than you want, so remove privileges the app does not need.

## Run as a non-root user

- **Set `USER` in the Dockerfile.** Many official images ship a user: `USER node`, `USER www-data`, `USER nonroot` in distroless. Use it.
- **Create a user when the image has none.** Fixed numeric IDs are better than names for orchestrators that check ownership.
- **Own only what the app must write.** `COPY --chown=app:app` for writable directories; keep code and binaries root-owned and read-only.
- **Use high ports.** Non-root users cannot bind ports below 1024 by default; listen on 8080 and map it with `ports:` or the proxy.
- **Place `USER` after the steps that need root** (package installs) and before `CMD`.

```dockerfile
RUN groupadd --system --gid 10001 app \
 && useradd --system --uid 10001 --gid app --no-create-home app
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY --chown=app:app --from=build /app/data ./data
USER 10001:10001
CMD ["node", "dist/server.js"]
```

Alpine uses `addgroup -S` and `adduser -S` instead of `groupadd` and `useradd`.

## Read-only root filesystem and tmpfs

- **Run with a read-only root filesystem when the app allows it.** Attackers cannot drop binaries or change code.
- **Give the app explicit writable places.** Use `tmpfs` for temp and runtime files and named volumes for state.
- **Find what the app writes before enabling it.** Run once, watch for "read-only file system" errors, and add each needed path.

```yaml
services:
  api:
    read_only: true
    tmpfs:
      - /tmp
      - /run
    volumes:
      - uploads:/app/uploads
volumes:
  uploads:
```

```bash
docker run --read-only --tmpfs /tmp app:test
```

## Capabilities and privileges

- **Drop all capabilities, add back only what is needed.** Most web apps need none.
- **Block privilege escalation.** `no-new-privileges` stops setuid binaries from gaining more rights.
- **Never use `privileged: true`** in application services. It disables most isolation. If a service seems to need it, find the single capability or device it really uses.
- **Avoid mounting the Docker socket.** `/var/run/docker.sock` inside a container is root on the host, and a read-only mount does not change that. If a tool needs it, isolate that tool and consider a socket proxy that limits API calls.
- **Avoid `network_mode: host` and `pid: host`** unless the service is host-level tooling and you accept the exposure.
- **Keep the default seccomp and AppArmor profiles.** Do not set `seccomp=unconfined` to silence an error; find the blocked call instead.
- **Set resource limits.** Memory and CPU limits and a PID limit contain runaway or abusive workloads.

```yaml
services:
  api:
    cap_drop: [ALL]
    cap_add: [NET_BIND_SERVICE]   # only if binding a port below 1024
    security_opt:
      - no-new-privileges:true
    pids_limit: 200
    mem_limit: 512m
```

```bash
docker run --cap-drop=ALL --security-opt no-new-privileges app:test
```

## Secrets

- **Never bake secrets into an image.** Not in `ENV`, `ARG`, `COPY .env`, or a file removed in a later layer. Image layers and `docker history` keep them.
- **Pass runtime secrets at runtime.** Compose `secrets:` (files mounted at `/run/secrets/<name>`), orchestrator secrets, or a secret manager. Environment variables are visible to `docker inspect` and child processes, so files are safer.
- **Use build secrets for build-time credentials.** `RUN --mount=type=secret,id=npm_token` exposes the value only to that step and leaves no layer.
- **Read secrets from files in the app** when supported (`*_FILE` variables in many official images).
- **Keep secrets out of build context and logs.** `.dockerignore` for `.env*`; do not print variables in entrypoint scripts.
- **Rotate anything that leaked.** Deleting a file from history does not make a published credential safe again.
- **Use placeholders in examples and docs.** Commit `.env.example` with fake values only.

```dockerfile
RUN --mount=type=secret,id=npm_token \
    NPM_TOKEN="$(cat /run/secrets/npm_token)" npm ci
```

```bash
docker build --secret id=npm_token,src=./.npm-token .
```

## Minimal and trusted images

- **Use official or verified publisher images** and read what they contain.
- **Prefer small bases.** `-slim`, distroless, or Alpine (when compatible) reduce packages, and so the number of possible vulnerabilities. Fewer tools also mean less for an attacker to use.
- **Use multi-stage builds** so compilers, package managers, and test tools are not in the final image.
- **Pin versions and digests,** and rebuild regularly. A pinned image that is never rebuilt collects known vulnerabilities; automate updates with a bot or scheduled CI rebuilds.
- **Install only what runs.** `--no-install-recommends`, no editors, no `curl` unless healthchecks use it.
- **Remove setuid/setgid binaries** that the runtime does not need, if the base image has them and policy requires it.
- **Verify downloads.** Check checksums or signatures for anything fetched with `curl` or `ADD`; do not pipe a remote script into a shell.
- **Consider image signing and provenance** (for example Docker Content Trust, Sigstore cosign, or build attestations) when you publish images for others or deploy under a supply chain policy.

## Image scanning

- **Scan in CI and on a schedule.** New vulnerabilities appear after an image ships, so scanning only at build time is not enough.
- **Fail the build on fixable high and critical findings,** and keep an explicit, reviewed ignore list with reasons and expiry dates for the rest.
- **Scan the final image,** not only the source tree, so the base layers are covered.
- **Generate an SBOM** when consumers or policy ask for one.
- **Use the tool the project already has.** Docker Scout, Trivy, and Grype are common; pick one and keep it.

```bash
# Examples; use the scanner already in the project
docker scout cves app:test
trivy image --severity HIGH,CRITICAL --exit-code 1 app:test
```

- **Lint the Dockerfile too.** hadolint catches insecure patterns (see `ci-and-testing.md`).

## Network exposure

- **Publish the fewest ports.** Internal services stay on the Compose network.
- **Bind local-only services to loopback.** `127.0.0.1:5432:5432`.
- **Remember that published ports can bypass host firewall rules.** Docker adds its own rules for published ports; do not assume `ufw` blocks them. Bind to a specific address, or filter in the `DOCKER-USER` chain.
- **Use separate networks** for the proxy, application, and data layers.
- **Do not expose the Docker daemon over TCP** without TLS and client authentication.

## Host and daemon

- **Keep Docker Engine and the base OS patched.** Container isolation relies on the kernel.
- **Consider rootless mode or user namespace remapping** where the platform supports it and the workload allows it.
- **Limit who is in the `docker` group.** Membership is equivalent to root on the host.
- **Set log rotation** at the daemon or per-service so logs cannot fill the disk.

## Anti-patterns

- Container runs as root with a writable filesystem and all capabilities -> `USER`, `read_only`, `cap_drop: [ALL]`.
- `privileged: true` to fix a permission error -> identify the one capability or device needed.
- `ENV API_KEY=...` or `ARG TOKEN` for a real credential -> runtime secret or build secret mount.
- Mounting `/var/run/docker.sock` into an app container -> redesign, or use a restricted proxy.
- Deleting a secret file in a later `RUN` -> it is still in the earlier layer; rebuild without ever adding it.
- Scanning once at release -> scheduled scans, and rebuild with updated bases.
- Relying on `ufw` alone to hide published container ports -> bind to loopback or filter in `DOCKER-USER`.
- `chmod -R 777` to fix volume permissions -> match the numeric UID/GID.

## Review checklist

- [ ] Final stage sets a non-root `USER` (preferably numeric).
- [ ] `read_only: true` with explicit `tmpfs` or volumes where the app allows it.
- [ ] `cap_drop: [ALL]` plus only the capabilities that are needed; `no-new-privileges` on.
- [ ] No `privileged`, no Docker socket mount, no host network or PID without a stated reason.
- [ ] No secrets in layers, `ENV`, `ARG`, committed env files, or logs.
- [ ] Base image is official or verified, pinned, minimal, and rebuilt on a schedule.
- [ ] Image scan runs in CI and fails on fixable high or critical findings.
- [ ] Published ports are minimal and loopback-bound where possible.
- [ ] Resource limits and log rotation are configured.

## Sources

- Docker, Docker Engine security — https://docs.docker.com/engine/security/
- Docker, Dockerfile best practices — https://docs.docker.com/build/building/best-practices/
- Docker, Build secrets — https://docs.docker.com/build/building/secrets/
- Docker, Compose file reference (secrets, read_only, cap_drop, security_opt) — https://docs.docker.com/reference/compose-file/
- Docker, Packet filtering and firewalls — https://docs.docker.com/engine/network/packet-filtering-firewalls/
- Docker Scout documentation — https://docs.docker.com/scout/
- hadolint — https://github.com/hadolint/hadolint
