# Docker in CI and testing images (buildx, hadolint, smoke tests)

The project's existing CI system and workflow files win. Extend them; do not switch CI providers or build tools to follow this file.

Read this when: adding a Docker build to CI, speeding up image builds with a cache, linting a Dockerfile, writing a smoke test for an image, or putting a size budget on an image.

## What a CI pipeline for an image does

1. Lint the Dockerfile and validate the Compose file.
2. Build the image (with a cache).
3. Run tests and a smoke test against the built image.
4. Scan the image.
5. Push only on the branches or tags that should publish, with the right tags.

Keep each step failing the pipeline. A pipeline that builds but never runs the image proves little.

## Lint first

- **Run hadolint on every Dockerfile.** It checks Dockerfile best practices and runs ShellCheck on `RUN` lines.
- **Fail on warnings that matter, and configure the rest.** Put exceptions in `.hadolint.yaml` with a comment saying why; avoid blanket ignores.
- **Ignore a single rule inline when needed.** A `# hadolint ignore=DL3008` comment above one instruction documents a deliberate exception.
- **Validate Compose.** `docker compose config -q` for every file combination in use fails on invalid YAML or missing required variables.

```bash
hadolint Dockerfile
docker run --rm -i hadolint/hadolint < Dockerfile   # when not installed locally
docker compose -f compose.yaml -f compose.prod.yaml config -q
```

```yaml
# .hadolint.yaml
failure-threshold: warning
ignored:
  - DL3008   # apt versions are not pinned; base image is pinned instead
```

## Build with buildx

- **Use Buildx with BuildKit.** It is the standard builder in current Docker and supports cache export, multi-platform builds, secrets, and attestations.
- **Name a target stage in CI.** `--target test` builds the test stage; the default build produces the runtime image.
- **Pass build metadata as args and labels.** Version and commit SHA feed the OCI labels (see `naming-conventions.md`).
- **Do not rely on the local daemon cache in CI.** Runners are usually fresh, so import and export the cache explicitly.
- **Build once, promote the same image.** Test the exact image you will deploy; do not rebuild per environment.

```bash
docker buildx build \
  --target runtime \
  --build-arg GIT_SHA="$GIT_SHA" \
  --tag registry.example.com/shop/api:"$GIT_SHA" \
  --load .
```

`--load` loads the image into the local daemon for testing; `--push` publishes it. Multi-platform builds cannot be loaded into the classic image store, so test one platform locally and push the full set after tests pass.

## Cache in CI

- **Pick a cache backend that survives between runs.** Options include the registry cache, the GitHub Actions cache, and a local directory restored by the CI cache feature.
- **Use `--cache-from` and `--cache-to`.** Import before building, export after.
- **Use `mode=max` to cache intermediate stages.** Multi-stage builds cache the build stage only with max mode.
- **Keep the Dockerfile cache-friendly first.** The best cache backend cannot help a Dockerfile that copies the source before installing dependencies.
- **Use a separate cache reference per branch family if collisions are a problem,** and fall back to the default branch cache.
- **Expire caches.** Registry and CI caches grow without limit unless cleaned.

```bash
docker buildx build \
  --cache-from type=registry,ref=registry.example.com/shop/api:buildcache \
  --cache-to type=registry,ref=registry.example.com/shop/api:buildcache,mode=max \
  --tag registry.example.com/shop/api:"$GIT_SHA" .
```

```yaml
# GitHub Actions flavor of the same idea
- uses: docker/setup-buildx-action@v3
- uses: docker/build-push-action@v6
  with:
    context: .
    push: false
    load: true
    tags: app:test
    cache-from: type=gha
    cache-to: type=gha,mode=max
```

Check the action versions in the project's workflows and the actions' docs; pin to what the repository already uses.

## Testing the image

- **Test the built image, not just the source.** Missing files, a wrong `CMD`, or a missing shared library only show up when the image runs.
- **Run unit tests in a `test` stage or in a container from the build stage** when they need the build toolchain.
- **Keep the runtime image free of test tools.** Put them in a separate stage.
- **Make tests hermetic.** Use Compose services for databases and caches with healthchecks, not shared external ones.

```dockerfile
FROM build AS test
RUN npm test
```

```bash
docker build --target test .         # fails the build if tests fail
docker build --target runtime -t app:test .
```

### Smoke tests

A smoke test answers "does this image start and do the one thing it exists to do?".

- **Check the process starts and stays up.** Run it, wait for health, then query it.
- **Hit the health endpoint or a trivial route.** Use `curl` from the host or a sidecar container, so the image does not need `curl` installed.
- **Check the user and filesystem assumptions.** Assert the image runs as non-root and the expected files exist.
- **Check the CLI for tool images.** `docker run --rm app:test --version`.
- **Always clean up.** Use `trap` to remove containers even when a check fails.

```bash
#!/usr/bin/env bash
set -euo pipefail
image="${1:-app:test}"
cid="$(docker run -d -p 127.0.0.1:18080:8080 "$image")"
trap 'docker rm -f "$cid" >/dev/null' EXIT
for _ in $(seq 1 30); do
  curl -fsS http://127.0.0.1:18080/health && exit 0
  sleep 1
done
echo "smoke test failed" >&2
docker logs "$cid" >&2
exit 1
```

```bash
# Image-level assertions
test "$(docker run --rm --entrypoint id "$image" -u)" != "0"
docker inspect --format '{{.Config.User}}' "$image"
```

### Compose-based integration tests

- **Start the stack and wait for health.** `docker compose up -d --wait` waits for services to be running or healthy.
- **Run the test runner as a service or with `docker compose run`,** and take its exit code as the result.
- **Tear down in all cases,** including on failure: `docker compose down -v` in a shell `trap` (as below) or a CI `always()` step. Use a unique project name per job (`-p ci-$RUN_ID`) so parallel jobs do not collide.
- **Print logs on failure** (`docker compose logs`) so a red build is debuggable.

```bash
p="ci-$RUN_ID"
trap 'docker compose -p "$p" logs --tail=50; docker compose -p "$p" down -v' EXIT
docker compose -p "$p" up -d --wait
docker compose -p "$p" run --rm tests
```

## Size and quality checks

- **Set a size budget and fail when it is exceeded.** Image bloat usually means a missing multi-stage step or a forgotten cache.
- **Look at layers when the size jumps.** `docker history` shows the largest layers; tools such as dive give a layer-by-layer file view.
- **Check the number of packages and the base age** as a proxy for attack surface.

```bash
size=$(docker image inspect app:test --format '{{.Size}}')
max=$((200 * 1024 * 1024))
if [ "$size" -gt "$max" ]; then
  echo "image is $size bytes, budget is $max" >&2
  exit 1
fi
```

- **Scan the image** with the project's scanner and fail on fixable high and critical findings (see `security-hardening.md`).
- **Check reproducibility lightly.** The same commit should produce a working image; pin base images and lockfiles so it does.

## Tagging and pushing

- **Push only after all checks pass.**
- **Tag by commit SHA on every build and by version on releases.** Do not push `latest` as the thing deployments depend on (see `naming-conventions.md`).
- **Do not push from pull requests from forks** and never expose registry credentials to them.
- **Store registry credentials in the CI secret store,** log in with a short-lived or scoped token, and log out or discard the credentials after the job.
- **Prune after builds on self-hosted runners.** `docker system prune` and `docker builder prune` keep disk usage bounded; run them on a schedule, not blindly inside a job that shares a daemon with others.

## Anti-patterns

- Pipeline only runs `docker build` -> add lint, a smoke test, and a scan.
- No cache in CI, so every run installs all dependencies -> `--cache-from` and `--cache-to`.
- Rebuilding the image for each environment -> build once, promote the tag.
- Smoke test that never stops its container -> `trap` cleanup.
- `sleep 30` instead of waiting for health -> poll the health endpoint or use `up --wait`.
- Tests that depend on a shared database on the runner -> Compose service with a unique project name.
- `docker system prune -af` on a shared runner -> scoped cleanup.
- Registry password in the workflow file -> CI secret store.

## Review checklist

- [ ] hadolint and `docker compose config -q` run in CI and fail the build on errors.
- [ ] The image is built with buildx and a persistent cache; the Dockerfile is cache-friendly.
- [ ] Tests run against the built image or a `test` stage.
- [ ] A smoke test starts the image, checks health, and cleans up on failure.
- [ ] Integration tests use a unique project name and tear the stack down in all cases.
- [ ] Image size budget and vulnerability scan are enforced.
- [ ] Images are tagged by commit SHA, and by version on release; no deploy relies on `latest`.
- [ ] Registry credentials come from the CI secret store and are not available to untrusted pull requests.

## Sources

- Docker, Build best practices — https://docs.docker.com/build/building/best-practices/
- Docker, Build cache and cache backends — https://docs.docker.com/build/cache/
- Docker, Buildx — https://docs.docker.com/build/concepts/overview/
- Docker, CI with GitHub Actions — https://docs.docker.com/build/ci/github-actions/
- Docker, Compose startup order — https://docs.docker.com/compose/how-tos/startup-order/
- hadolint — https://github.com/hadolint/hadolint
- Open Container Initiative, Image annotations — https://github.com/opencontainers/image-spec/blob/main/annotations.md
