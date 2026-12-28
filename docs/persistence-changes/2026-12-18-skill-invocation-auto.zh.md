---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-12-18-skill-invocation-auto

[English](2026-12-18-skill-invocation-auto.md) | 中文

## 概述

为自动附加的技能指令来源增加可选字段 `auto: true` 标记。

## 目录

- [声明](#declaration)
- [兼容性](#compatibility)
- [验证](#verification)
- [开发备注](#dev-note)

<a id="declaration"></a>
## 声明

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
## 兼容性

不带该标记的既有记录仍然有效，表示技能由用户手势或模型调用应用。新记录携带可选标记；不认识它的读取方会忽略该附加属性，已应用技能列表会跳过带标记的记录，从而不把预加载的技能报告为用户应用。

<a id="verification"></a>
## 验证

pnpm exec vitest run packages/skill/tool-skill/tests packages/api/session-controller/tests：重基前 1194 项测试通过；该标记由技能目录与 tool-skill 测试覆盖。

<a id="dev-note"></a>
## 开发备注

无。
