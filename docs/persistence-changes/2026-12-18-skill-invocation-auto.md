---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-12-18-skill-invocation-auto

English | [中文](2026-12-18-skill-invocation-auto.zh.md)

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
id: 2026-12-18-skill-invocation-auto
baseline: false
changes:
  - root: "event:agent/inbox/spliced"
    previous: "2026-11-25-latest-reminder-source"
    after: "cc668e781ffde0db9b446e27bb3e6d168e65a2703849f5f7d9f072738cc33858"
    decision: same-version
  - root: "event:developer/message"
    previous: "2026-11-25-latest-reminder-source"
    after: "f9cbb5addb4a90239733e0ef7154f466045b6983143ad4cb6020d3ae338b8fe8"
    decision: same-version
  - root: "event:session/title-llm-request"
    previous: "2026-11-25-latest-reminder-source"
    after: "3ba48827e900110befc570908910127f37f7e6b92ec4e4142366c907cb683a1c"
    decision: same-version
  - root: "event:user/message"
    previous: "2026-11-25-latest-reminder-source"
    after: "40c46ef5a8d9ae5ef0636c1dface7c37e9c17cd8e0024e08f840168b74b0e989"
    decision: same-version
```

<a id="compatibility"></a>
## Compatibility

Existing records without the flag remain valid and mean the skill was applied by a user gesture or a model call. New records carry the optional flag; readers that do not know it ignore the extra property, and the applied-skill list skips flagged records so preloaded skills are not reported as user-applied.

<a id="verification"></a>
## Verification

pnpm exec vitest run packages/skill/tool-skill/tests packages/api/session-controller/tests: 1194 tests passed before the rebase; the flag is covered by the skill catalog and tool-skill suites.

<a id="dev-note"></a>
## Dev Note

None.
