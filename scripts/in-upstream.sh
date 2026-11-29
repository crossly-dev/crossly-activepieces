#!/usr/bin/env bash
# Build, lint and test the piece exactly as it would sit in activepieces/activepieces:
# shallow-clone upstream main, drop piece/ in at packages/pieces/community/crossly, register it in
# tsconfig.base.json, then run upstream's own install, build, lint and test for it.
#   scripts/in-upstream.sh [workdir]        (default: ./.upstream)
# Leaves the checkout in place so release.yml can bundle from it.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="${1:-$ROOT/.upstream}"
REF="${UPSTREAM_REF:-main}"

if [ ! -d "$WORK/.git" ]; then
  git clone --depth 1 --branch "$REF" https://github.com/activepieces/activepieces.git "$WORK"
fi
DEST="$WORK/packages/pieces/community/crossly"
rm -rf "$DEST"
mkdir -p "$DEST"
cp -R "$ROOT/piece/." "$DEST/"

node - "$WORK/tsconfig.base.json" <<'JS'
const fs = require('fs');
const file = process.argv[2];
const config = JSON.parse(fs.readFileSync(file, 'utf8'));
const paths = config.compilerOptions.paths;
paths['@activepieces/piece-crossly'] = ['packages/pieces/community/crossly/src/index.ts'];
config.compilerOptions.paths = Object.fromEntries(Object.entries(paths).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(file, JSON.stringify(config, null, 2) + '\n');
JS

cd "$WORK"
bun install
npx turbo run build --filter=@activepieces/piece-crossly
npx turbo run lint --filter=@activepieces/piece-crossly
(cd "$DEST" && npx vitest run)
echo "crossly piece: build, lint and tests passed against activepieces@$(git rev-parse --short HEAD)"
