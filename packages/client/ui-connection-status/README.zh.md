---
description: "Web 会话标题栏中的互联网连接状态标签：显示公网端点是否可达、是否缓慢或离线。"
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-connection-status

[English](README.md) | 中文

## 概述

本包在会话标题栏操作区贡献一个状态标签。它每 30 秒并行探测公网连通性端点，并显示互联网访问是在线、缓慢还是离线，从而在对话视图中直接看到连接断开或变慢。

## 目录

- [使用此包](#use-this-package)
- [备注](#notes)
- [开发备注](#dev-note)

-----

<a id="use-this-package"></a>
## 使用此包

该标签渲染在 `conversation.session.header.actions` 插槽中，使用 `connectionStatus` 语言命名空间中的在线、缓慢和离线本地化文案。浏览器的 `offline` 事件与 `navigator.onLine` 会立即把标签置为离线；连接离线或缓慢不会阻止输入。

<a id="notes"></a>
## 备注

该标签只从浏览器侧观察互联网可达性；它不新增 Host 端点、Session 事件或模型上下文。出站探测使用 `no-cors` 请求，并为每次探测设置较短超时。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护说明</summary>

无。

</details>
