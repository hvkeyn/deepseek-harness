---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-12-28-skill-invocation-auto

English | [中文](2026-12-28-skill-invocation-auto.zh.md)

## Summary

Marks automatically attached skill instructions with an optional `auto: true` source flag.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

```yaml persistence-change
schemaVersion: 1
id: 2026-12-28-skill-invocation-auto
baseline: false
changes:
  - root: "event:agent/inbox/spliced"
    previous: "2026-12-16-browser-screenshot-css-viewport"
    after: "db096c3bb0a47f7ada282f78dd17be037b027eeed77364e0656a287cd0fa9723"
    decision: same-version
  - root: "event:developer/message"
    previous: "2026-12-16-browser-screenshot-css-viewport"
    after: "4d5e8ae29d17c7ed2402130763f8497e37180fbdd19034701f89398f227d1cd4"
    decision: same-version
  - root: "event:session/title-llm-request"
    previous: "2026-12-16-browser-screenshot-css-viewport"
    after: "24d2186d2a1d0216d1fba668aaf52494e599238c41efa59991efcd04c89c889d"
    decision: same-version
  - root: "event:user/message"
    previous: "2026-12-16-browser-screenshot-css-viewport"
    after: "c444e2f5e19ef3fcf36bea07feb86a5fdf9552b4de85eccc98a2d13195da4c16"
    decision: same-version
```

<a id="compatibility"></a>
## Compatibility

Existing records without the flag remain valid and mean the skill was applied by a user gesture or a model call. New records carry the optional flag; readers that do not know it ignore the extra property, and the applied-skill list skips flagged records so preloaded skills are not reported as user-applied.

<a id="verification"></a>
## Verification

pnpm exec vitest run packages/skill/tool-skill/tests packages/api/session-controller/tests: the flag is covered by the skill catalog and tool-skill suites.

<a id="dev-note"></a>
## Dev Note

None.
