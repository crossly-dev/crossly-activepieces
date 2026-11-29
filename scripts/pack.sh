#!/usr/bin/env bash
# Bundle the piece with activepieces' own publish bundler (one self-contained index.bundle.js, the same artifact
# release-pieces.yml ships), rename it to our npm package, smoke-load it, and npm pack it into ./out.
# Run after scripts/in-upstream.sh, with the same workdir.
#   scripts/pack.sh [workdir]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="${1:-$ROOT/.upstream}"
NPM_NAME="activepieces-piece-crossly"
DEST="$WORK/packages/pieces/community/crossly"

# Exactly what upstream's release-pieces.yml does (tools/scripts/utils/publish-npm-package.ts): call the bundler
# function directly; the built CLI binary cannot resolve its own deps from dist/.
cat > "$WORK/tools/scripts/pieces/crossly-bundle.ts" <<'TS'
import { preparePieceDistForPublish } from '../../../packages/cli/src/lib/utils/prepare-piece-utils'
preparePieceDistForPublish(process.argv[2]).catch((error) => {
  console.error(error)
  process.exit(1)
})
TS
(cd "$WORK" && npx ts-node -r tsconfig-paths/register -P packages/server/engine/tsconfig.lib.json tools/scripts/pieces/crossly-bundle.ts packages/pieces/community/crossly)

node - "$DEST/dist/package.json" "$NPM_NAME" <<'JS'
const fs = require('fs');
const [file, name] = process.argv.slice(2);
const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
Object.assign(pkg, {
  name,
  description: 'Crossly for Activepieces: instant webhook triggers and actions for crosslisting, inventory, orders and offers.',
  keywords: ['activepieces', 'activepieces-piece', 'crossly', 'crosslisting', 'reseller', 'ebay', 'poshmark', 'mercari', 'depop'],
  homepage: 'https://github.com/crossly-dev/crossly-activepieces#readme',
  repository: { type: 'git', url: 'git+https://github.com/crossly-dev/crossly-activepieces.git' },
  bugs: { url: 'https://github.com/crossly-dev/crossly-activepieces/issues' },
  license: 'MIT',
  author: 'Crossly <dev@crossly.net>',
});
pkg.files = [...new Set([...(pkg.files ?? []), 'README.md'])];
fs.writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n');
JS
cp "$ROOT/piece/README.md" "$DEST/dist/README.md"

# The bundle must load on its own and expose the whole piece.
(cd "$DEST/dist" && node -e "
const mod = require('./' + require('./package.json').main);
const piece = mod.crossly;
const a = Object.keys(piece.actions()).length, t = Object.keys(piece.triggers()).length;
if (a < 16 || t < 19) throw new Error('bundle exposes ' + a + ' actions and ' + t + ' triggers');
console.log('bundle ok: ' + a + ' actions, ' + t + ' triggers');
")

mkdir -p "$ROOT/out"
(cd "$DEST/dist" && npm pack --pack-destination "$ROOT/out")
ls -la "$ROOT/out"
