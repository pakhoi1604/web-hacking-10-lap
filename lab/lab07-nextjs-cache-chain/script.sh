#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

profile="${1:-vulnerable}"
case "$profile" in
  vulnerable) origin='https://vulnerable.lab07.test'; service='victim-vulnerable'; boot_var='LAB07_BOOT_ID_VULNERABLE' ;;
  patched) origin='https://patched.lab07.test'; service='victim-patched'; boot_var='LAB07_BOOT_ID_PATCHED' ;;
  hardened) origin='https://hardened.lab07.test'; service='victim-vulnerable'; boot_var='LAB07_BOOT_ID_VULNERABLE' ;;
  test) node --test tests/*.test.js; exit 0 ;;
  *) echo "Usage: $0 [vulnerable|patched|hardened|test]" >&2; exit 64 ;;
esac

docker compose up -d --build certs victim-vulnerable victim-patched gateway
docker compose --profile runner build harness
gateway_hash="$(sha256sum infra/nginx/nginx.conf infra/nginx/conf.d/lab07.conf | sha256sum | awk '{print $1}')"
if rg -q 'proxy_cache' infra/nginx; then
  echo 'Gateway response-cache directive detected' >&2
  exit 1
fi
source_hash="$(find victim/app -type f -print0 | sort -z | xargs -0 sha256sum | sha256sum | awk '{print $1}')"
positive_control=''
if [ "$profile" != vulnerable ]; then
  if ! positive_control="$(node tests/harness/find-positive-control.js results "$gateway_hash" "$source_hash")"; then
    echo "A matching persisted vulnerable 14.2.9 positive control is required before $profile." >&2
    exit 2
  fi
fi

run_ids=()
for trial in 1 2 3; do
  old_id="$(docker compose ps -q "$service" || true)"
  boot_id="${profile}-$(date +%s)-$$-$trial"
  export "$boot_var=$boot_id"
  docker compose rm -sf "$service"
  docker compose up -d --force-recreate "$service" gateway
  new_id="$(docker compose ps -q "$service")"
  if [ -z "$new_id" ] || [ "$new_id" = "$old_id" ]; then
    echo "Trial $trial: victim recreation was not verified" >&2
    exit 1
  fi
  for _ in $(seq 1 30); do
    if [ "$(docker inspect -f '{{.State.Health.Status}}' "$new_id")" = 'healthy' ]; then break; fi
    sleep 1
  done
  if [ "$(docker inspect -f '{{.State.Health.Status}}' "$new_id")" != 'healthy' ]; then
    echo "Trial $trial: victim health check did not pass" >&2
    exit 1
  fi
  run_id="${profile}-$(date +%s%N)-$trial"
  run_ids+=("$run_id")
  started_at="$(docker inspect -f '{{.State.StartedAt}}' "$new_id")"
  image_id="$(docker inspect -f '{{.Image}}' "$new_id")"
  next_version='14.2.9'
  [ "$profile" = patched ] && next_version='14.2.10'
  actual_version="$(docker compose exec -T "$service" node -p "require('next/package.json').version")"
  actual_boot_id="$(docker compose exec -T "$service" node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>r.json()).then(x=>process.stdout.write(x.bootId))")"
  if [ "$actual_version" != "$next_version" ] || [ "$actual_boot_id" != "$boot_id" ]; then
    echo "Trial $trial: runtime version or boot identity mismatch" >&2
    exit 1
  fi
  lock_hash="$(sha256sum "victim/manifests/$next_version/package-lock.json" | awk '{print $1}')"
  set +e
  LAB07_ORIGIN="$origin" LAB07_RECREATED_CONTAINER=true LAB07_PROFILE_PINNED=true \
  LAB07_GATEWAY_NO_RESPONSE_CACHE=true LAB07_TRANSCRIPT_ID="$run_id" \
  LAB07_CONTAINER_ID="$new_id" LAB07_CONTAINER_STARTED_AT="$started_at" \
  LAB07_IMAGE_ID="$image_id" LAB07_NEXT_VERSION="$actual_version" LAB07_PROFILE="$profile" \
  LAB07_GATEWAY_CONFIG_HASH="$gateway_hash" LAB07_SOURCE_HASH="$source_hash" LAB07_LOCK_HASH="$lock_hash" \
  docker compose --profile runner run --rm \
    -e LAB07_ORIGIN -e LAB07_RECREATED_CONTAINER -e LAB07_PROFILE_PINNED \
    -e LAB07_GATEWAY_NO_RESPONSE_CACHE -e LAB07_TRANSCRIPT_ID -e LAB07_CONTAINER_ID \
    -e LAB07_CONTAINER_STARTED_AT -e LAB07_IMAGE_ID -e LAB07_NEXT_VERSION -e LAB07_PROFILE \
    -e LAB07_GATEWAY_CONFIG_HASH -e LAB07_SOURCE_HASH -e LAB07_LOCK_HASH harness
  runner_status=$?
  set -e
  ./tests/harness/collect-ground-truth.sh "$service" "results/$run_id"
  if [ "$runner_status" -ne 0 ] && [ "$runner_status" -ne 2 ]; then
    exit "$runner_status"
  fi
done

if [ "$profile" != vulnerable ]; then
  node tests/harness/write-comparison.js results "$profile" "$positive_control" "${run_ids[@]}"
fi
