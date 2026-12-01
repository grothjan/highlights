# ADR 0001: Popup `Copy` normalizes whitespace to a single line

- Status: accepted
- Date: 2026-11-30

## Context

The popup `Copy` action (`copyBtn` in `content.js`) serializes via
`Range.toString()` (selection popup) / `Node.textContent` (mark popup) and
then applies `.replace(/\s+/g, ' ').trim()`.

Rendered line breaks are CSS layout (`display: block`, `<br>`, `<li>`), not
characters in the DOM, so both getters are blind to them — the normalization
only removes whatever whitespace happens to exist in the source text.
Side effect: adjacent text nodes with no DOM whitespace between them (e.g.
minified `<li>a</li><li>b</li>`) get copied *glued* together as `ab`.

Layout-aware alternatives considered:

- `Selection.toString()` — serializes like Ctrl+C text/plain, inserts `\n`
  at block boundaries. Only works on the live selection: free in the
  selection popup, unusable for stored mark groups.
- Temporarily selecting the mark group, then `Selection.toString()` or
  `execCommand('copy')` — visible selection flicker, clobbers and must
  restore the user's selection, and fires `selectionchange`, which triggers
  the host page's own selection handlers (e.g. Medium-style toolbars).
- `range.cloneContents()` into a hidden rendered element + `innerText` —
  no selection side effects, but the serialization is a heuristic
  approximation (lists, tables, grids yield surprising newline counts;
  `text-transform` leaks into the clipboard), and a range spanning the mark
  group also captures unhighlighted text between the marks.

## Decision

Keep single-line normalization. It is deterministic, side-effect free, and
identical to what the panel displays and `Copy all` exports — `Copy` on one
quote produces the same text as its line in `Copy all`. Typical highlights
are short quotes for notes, where one line is the desired format anyway.

## Consequences

- Multi-paragraph / list structure is lost on copy; words can glue where the
  DOM has no whitespace between elements.
- Introducing structured copy later creates a second text flavor that
  diverges from `Copy all`; making them consistent would mean embedded
  newlines inside markdown bullets, which is worse.

## When to revisit

Rebuild only if highlights regularly span paragraphs or list items AND the
paste target benefits from that structure. Signals: user requests for
preserved paragraph breaks, or bug reports about glued words.

If rebuilt:

- Preferred path: hidden `cloneContents` + `innerText` clone — no selection
  side effects. Accept that `Copy` then diverges from `Copy all`, or rebuild
  both.
- Cheap partial upgrade available anytime: `Selection.toString()` in the
  selection popup only (one-line change, no side effects).
- Avoid the temporary-selection route: flicker plus page-side
  `selectionchange` handlers are worse than the problem being solved.
