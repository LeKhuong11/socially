#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
export SOCIALLY_PROJECT_DIR="$PWD"
if [[ ! -e .env ]]; then
    umask 077
    tmp=$(mktemp .env.XXXXXXXX)
    trap 'rm -f -- "$tmp"' EXIT
    db_password=$(openssl rand -hex 24)
    jwt_secret=$(openssl rand -hex 32)
    sed -e "s/^POSTGRES_PASSWORD=$/POSTGRES_PASSWORD=$db_password/" \
        -e "s/^JWT_SECRET=$/JWT_SECRET=$jwt_secret/" \
        -e "s/YOUR_POSTGRES_PASSWORD/$db_password/" .env.example > "$tmp"
    ln "$tmp" .env
    rm -- "$tmp"
    trap - EXIT
fi
socially_compose() {
    cd -- "$SOCIALLY_PROJECT_DIR" || return
    docker compose --env-file .env -f docker/docker-compose.yml "$@"
}
prepare_images() {
    docker info >/dev/null || return
    local service image fingerprint previous=""
    fingerprint=$(
        {
            find src public prisma messages -type f ! -name '*.log' -print0
            find . -maxdepth 1 -type f \( -name 'package*.json' -o -name '*config*' -o -name 'next-env.d.ts' -o -name '.dockerignore' \) -print0
            printf '%s\0' docker/Dockerfile docker/docker-compose.yml
        } | sort -zu | xargs -0 sha256sum | sha256sum
    ) || return
    # Public build variables affect the compiled browser bundle.
    fingerprint=$(printf '%s\n%s' "$fingerprint" "$(sed -n '/^NEXT_PUBLIC_/p' .env)" | sha256sum) || return
    if [[ -f docker/.build-fingerprint ]]; then
        previous=$(cat docker/.build-fingerprint)
    fi
    local -a missing=()
    for service in schema app realtime; do
        image=$(socially_compose config --images "$service") || return
        if ! docker image inspect "$image" >/dev/null 2>&1; then
            missing+=("$service")
        fi
    done
    if [[ "$fingerprint" != "$previous" ]]; then
        echo "Source or build configuration changed. Building images."
        socially_compose build schema app realtime || return
        printf '%s\n' "$fingerprint" > docker/.build-fingerprint
    elif (( ${#missing[@]} )); then
        echo "Building missing images: ${missing[*]}"
        socially_compose build "${missing[@]}" || return
    else
        echo "Application images already exist."
    fi
    for service in db redis; do
        image=$(socially_compose config --images "$service") || return
        if ! docker image inspect "$image" >/dev/null 2>&1; then
            socially_compose pull "$service" || return
        fi
    done
    socially_compose ps --all
}
boot() {
    # Relative paths work with both the Linux CLI and Windows docker.exe.
    cd -- "$SOCIALLY_PROJECT_DIR" || return
    local compose_file="docker/docker-compose.yml"
    local env_file=".env"
    case "${1:-}" in
        '') docker compose --env-file "$env_file" -f "$compose_file" up --no-build -d --wait ;;
        --build) docker compose --env-file "$env_file" -f "$compose_file" up --build -d --wait ;;
        *) echo "Usage: boot [--build]" >&2; return 1 ;;
    esac
}
prepare_images
if [[ ${1:-} == boot ]]; then
    shift
    boot "$@"
else
    export -f boot
    export PS1='root@\h:/opt/socially# '
    echo "Run boot to start. Images are rebuilt automatically when source changes."
    exec bash --norc -i
fi
