---
name: archify
description: "Use this when an architecture, workflow, sequence, data flow, or lifecycle must become an explorable diagram: describe it as typed JSON, then render a self-contained interactive HTML page with focus and detail."
---

# Make an explorable architecture diagram

Use this instead of a static box diagram when the reader must **explore** the system: click a component to focus it, open a detail panel, switch light and dark.

1. **Describe the system as data first.** Write a small JSON document: `nodes` (id, label, kind: service / store / queue / user / external), `edges` (from, to, label, kind: sync / async / stream), and `flows` (ordered node ids that tell one end-to-end story). Keep ids stable and slug-shaped. This document is the reviewable artefact; the picture is generated from it.
2. **Ground every node and edge in the repository or the user's words.** A component you cannot point to is a guess: mark it `"assumed": true` and say so in the answer.
3. **Render one self-contained HTML file** (`write`): inline SVG or Canvas plus ~200 lines of vanilla JS, no network assets. Layout left-to-right by flow direction; group by deployment unit; label edges with the protocol, not a verb. Include: click-to-focus (dim everything unrelated), a detail panel showing the node's responsibility and its edges, a light/dark toggle, and keyboard focus for nodes.
4. **Keep it readable at one screen.** Cap 30 nodes per view and split into flows when larger; text under 14 px is not readable on a projector.
5. **Verify in a browser** with `pwsh` Playwright: the page loads with no console errors, clicking a node focuses it, the panel shows its edges, and the toggle keeps contrast legible. Screenshot the focused state for the report.
6. **Deliver** the HTML path, the JSON, a short reading order (which node to click first), and what is assumed.

Pairs with `visualize` for quick chat diagrams and `visual-explainer` for a designed page around the diagram.
