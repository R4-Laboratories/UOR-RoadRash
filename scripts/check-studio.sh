#!/usr/bin/env bash
set -euo pipefail
root=$(pwd)
studio=$(cd "${UPSTREAM_DIR:-../upstream}/verdant-studio" && pwd)
pin=$(node -p "require('./model/upstreams.json')['verdant-studio'].commit")
temp=$(mktemp -d)
trap 'git -C "$studio" worktree remove --force "$temp/model" >/dev/null 2>&1 || true; rm -rf "$temp"' EXIT
git -C "$studio" worktree add --quiet --detach "$temp/model" "$pin"
cd "$temp/model"
cargo build --release --target-dir "$temp/target" --manifest-path certified/packages/rust-std/verdant_studio/Cargo.toml
cp "$root/studio/race.jsonl" model/queue/roadrash.jsonl
"$temp/target/release/verdant_studio" admit model/queue/roadrash.jsonl
"$temp/target/release/verdant_studio" check
