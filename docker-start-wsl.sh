#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
export COMPOSE_FILE="$PWD/docker/docker-compose.yml"
export COMPOSE_ENV_FILES="$PWD/.env"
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
boot() {
    case "${1:-}" in
        '') docker compose up -d --wait ;;
        --build) docker compose up --build -d --wait ;;
        *) echo "Usage: boot [--build]" >&2; return 1 ;;
    esac
}
if [[ ${1:-} == boot ]]; then
    shift
    boot "$@"
else
    export -f boot
    echo "Run boot to start. Run boot --build to rebuild images."
    exec bash --norc -i
fi
