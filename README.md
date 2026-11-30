# Crossly for Activepieces

[![npm](https://img.shields.io/npm/v/@crossly/piece-crossly)](https://www.npmjs.com/package/@crossly/piece-crossly) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE) [![Docs](https://img.shields.io/badge/docs-crossly.net-0a7cff.svg)](https://crossly.net/docs/api-webhooks)

The [Activepieces](https://www.activepieces.com) piece for [Crossly](https://crossly.net): 19 instant webhook
triggers (sales, orders, offers, listings, stock, messages) and 16 actions (crosspost, delist, stock, tracking, offers
and more). What it does is in [piece/README.md](piece/README.md).

## Install

Activepieces → **Settings → My Pieces → Install Piece** → npm package **`@crossly/piece-crossly`**.

## Layout

| Path | What |
|---|---|
| `piece/` | The piece, laid out exactly as `packages/pieces/community/crossly` in activepieces/activepieces. |
| `scripts/in-upstream.sh` | Builds, lints and tests it inside a fresh activepieces checkout. |
| `scripts/generate-events.mjs` | Regenerates `piece/src/lib/common/events.ts` from the live Crossly webhook docs. |

## Kept current

CI runs on every push and daily against activepieces `main`, so a framework change breaks here first. A daily sync
regenerates the event catalog from https://crossly.net/docs/api-webhooks and releases a patch when it changes.
Releases publish to npm with provenance from GitHub Actions.

## Links

- [Create a free Crossly account](https://crossly.net/register)
- [Webhooks guide](https://crossly.net/docs/api-webhooks)
- [All Crossly developer tools](https://github.com/crossly-dev)

## License

MIT
