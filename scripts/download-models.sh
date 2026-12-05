#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root/apps/inference/models"
base_url="https://github.com/aadisang/hand-wave/releases/download/models-v1"
temporary=""
trap 'if [ -n "$temporary" ]; then rm -f "$temporary"; fi' EXIT

while read -r checksum path; do
  if [ -f "$path" ] && printf '%s  %s\n' "$checksum" "$path" | shasum -a 256 -c - >/dev/null 2>&1; then
    echo "Verified $path"
    continue
  fi

  mkdir -p "$(dirname "$path")"
  temporary="$(mktemp "${path}.XXXXXX")"
  curl --fail --location --retry 3 --output "$temporary" "$base_url/${path##*/}"
  printf '%s  %s\n' "$checksum" "$temporary" | shasum -a 256 -c -
  mv "$temporary" "$path"
  temporary=""
done <<'MODELS'
de171ee30748b1c637014f43e1e97ca93186a72882e68d655cad5c63bff773e1 best.ckpt
860b3bcf8cb9fd75377cf4cb5a304047372493f1e1c68cba054ecf874fba806a lm/neutral_english_4gram.kenlm
MODELS
