# ADR 0002: Painting carves existing marks; highlight identity is derived

- Status: accepted
- Date: 2026-12-01

## Context

Selecting inside an existing highlight and picking a color used to delete
almost the whole highlight: `wrapRange` expanded the touched mark to its
entire logical group (`marksIntersecting` → "touching one segment touches
the whole logical highlight"), unwrapped every segment, then re-wrapped only
the small selection. The group id (`mkid`), assigned once at creation, was
the only notion of identity — destroyed on every repaint.

Grilling produced a simpler model in which identity is *derived*, not
assigned. Scenario walkthrough: `szenarien.html`.

## Decision

**A highlight is a maximal contiguous same-colored run.** Two neighboring
marks belong to the same highlight iff

1. they have the same color,
2. no unhighlighted text character lies between them, and
3. either no block-level boundary lies between them, **or** the pieces on
   both sides were painted in one and the same act.

Inline element boundaries (bold, links) never separate. Block boundaries
(`</p>`, `</div>`, `<br>`, `<hr>`, list items, …) separate *unless* the
one-act rule applies.

**Painting** a selection:

- Every overlapped mark whose color differs from the picked color is cut at
  the selection edges; the untouched fringes keep their color *and* their
  `mkid`, the covered middle gets the picked color.
- Overlapped marks already in the picked color are left completely
  untouched — painting the same color over a contiguous highlight is a
  strict no-op.
- All newly painted pieces share one `mkid`: adopted from a same-colored
  marking they sit directly next to (extension heals into it), otherwise a
  fresh id.

`mkid` thus degrades from "group identity" to *join memory*: it exists only
so that pieces painted across a block boundary in one act stay connected.
Inline-contiguous runs need no id at all — adjacency + same color suffice.

There is **no retroactive merge**: two same-colored markings that meet at a
block boundary but were painted in separate acts stay separate; re-painting
them with the same color changes nothing. Joining them requires deleting
one side and repainting across the boundary in a single act.

`sameGroup`/`groupedMarks` recompute connected components on demand; mark
popup actions (recolor, remove, copy), the panel, and `Copy all` all follow
the derived identity.

## Consequences

- Cutting a hole always produces separate markings (unhighlighted text
  between them), no bookkeeping required.
- Repainting a hole with the original color merges everything back — unless
  a block boundary lies in the way.
- Recoloring a marking to the color of a directly adjacent marking merges
  them into one.
- A highlight spanning a paragraph boundary stays one marking even after
  holes are cut into it elsewhere; only severed pieces detach.
- Identity checks (`connected`) cost a range `toString()` plus a
  `getComputedStyle` scan of the elements between two marks — trivial at
  our mark counts.

## When to revisit

If users ever need non-adjacent pieces to be one logical highlight (the old
"multi-segment group"), or want a merge gesture for block-separated
same-colored markings, this model has no way to express it — the one-act
rule is the only join channel.
