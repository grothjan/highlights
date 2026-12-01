# Highlights

Minimalist Chromium extension (Manifest V3, no build step) for ephemeral
text highlighting. `content.js` is the entire feature: popup UI in shadow
DOM, mark wrapping, side panel. `background.js` handles toolbar/context-menu
plumbing.

## Verify

- `node --check content.js` — syntax only; there is no test suite.
- Manual: reload the extension at `chrome://extensions`, activate via the
  toolbar icon, exercise the selection/highlight popups.

## Decision records

- [ADR 0001](docs/adr/0001-copy-normalizes-whitespace.md) — popup `Copy`
  normalizes whitespace to one line; documents the layout-aware
  alternatives and when a rebuild is warranted.
- [ADR 0002](docs/adr/0002-painting-carves-and-derived-identity.md) —
  painting carves existing marks at selection edges; a highlight is a
  derived contiguous same-colored run, `mkid` only joins pieces painted
  across a block boundary in one act.
