---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-12-28-skill-invocation-auto

[English](2026-12-28-skill-invocation-auto.md) | 中文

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
## 兼容性

不带该标记的既有记录仍然有效，表示技能由用户手势或模型调用应用。新记录携带可选标记；不认识它的读取方会忽略该附加属性，已应用技能列表会跳过带标记的记录，从而不把预加载的技能报告为用户应用。

<a id="verification"></a>
## 验证

pnpm exec vitest run packages/skill/tool-skill/tests packages/api/session-controller/tests：该标记由技能目录与 tool-skill 测试覆盖。

<a id="dev-note"></a>
## 开发备注

无。
