<p align="center">
  <a href="https://crossly.net"><img src="https://crossly.net/logo.png" alt="Crossly" height="64"></a>
</p>
<h1 align="center">Crossly for Activepieces</h1>
<p align="center">Activepieces piece for Crossly: instant webhook triggers and actions to crosspost, delist and update inventory across eBay, Poshmark, Mercari, Depop and more.</p>
<p align="center">
  <a href="https://crossly.net"><img src="https://raw.githubusercontent.com/crossly-dev/.github/main/badges/official-integration.svg" alt="Official Crossly integration" height="28"></a><br>
  <a href="https://www.npmjs.com/package/@crossly/piece-crossly"><img src="https://img.shields.io/npm/v/@crossly/piece-crossly" alt="npm"></a>
  <a href="https://www.npmjs.com/package/@crossly/piece-crossly"><img src="https://img.shields.io/npm/dm/@crossly/piece-crossly" alt="npm downloads"></a>
  <a href="https://github.com/crossly-dev/crossly-activepieces/actions/workflows/ci.yml"><img src="https://github.com/crossly-dev/crossly-activepieces/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/crossly-dev/crossly-activepieces/blob/main/LICENSE"><img src="https://img.shields.io/github/license/crossly-dev/crossly-activepieces" alt="License"></a>
</p>
<p align="center">
  <a href="https://crossly.net/docs">Docs</a> ·
  <a href="https://crossly.net/docs/api-webhooks">Guide</a> ·
  <a href="https://crossly.net/register">Free account</a> ·
  <a href="https://github.com/crossly-dev">All Crossly repos</a>
</p>

## Quick start

Activepieces → **Settings → My Pieces → Install Piece** → npm package **`@crossly/piece-crossly`**.

Activepieces does not accept outside pull requests to its community pieces right now, so Crossly is installed as a custom piece from npm.

## Overview

The [Activepieces](https://www.activepieces.com) piece for [Crossly](https://crossly.net): 19 instant webhook
triggers (sales, orders, offers, listings, stock, messages) and 16 actions (crosspost, delist, stock, tracking, offers
and more). What it does is in [piece/README.md](https://github.com/crossly-dev/crossly-activepieces/blob/main/piece/README.md).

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

---

<p align="center">
  <a href="https://crossly.net"><img src="https://raw.githubusercontent.com/crossly-dev/.github/main/badges/crossly.svg" alt="Crossly"></a>
</p>
<p align="center">
  <b>Crossly</b>: list once, sell everywhere.<br>
  <a href="https://crossly.net">Website</a> · <a href="https://crossly.net/docs">API docs</a> · <a href="https://github.com/crossly-dev/crossly-sdk">SDK</a> · <a href="https://github.com/crossly-dev/crossly-cli">CLI</a> · <a href="https://github.com/crossly-dev/crossly-mcp">MCP</a> · <a href="https://github.com/crossly-dev">All repos</a>
</p>
