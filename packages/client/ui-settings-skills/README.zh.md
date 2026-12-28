---
description: "Web Plugins 设置中的技能管理标签页：列出本地技能，在不删除文件的前提下启用或停用技能，新增技能并删除用户技能。"
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-settings-skills

[English](README.md) | 中文

## Summary

本包在设置的 Plugins 页面贡献一个标签页。它读取 `skills` Remote 的管理目录（其中包含被模型隐藏的技能），通过 `skills/setEnabled` 切换技能启用状态，通过 `skills/create` 在 `<dshHome>/skills` 中写入新技能，并通过 `skills/remove` 仅删除该根目录下的文件。项目技能在此保持只读，因为其文件属于仓库。

## What the tab shows

- 每个目录技能的名称、描述和指令文件路径；
- 每个技能一个开关；关闭后模型工具和 `/` 建议中不再出现该技能，但文件保留在原处；
- 新增表单会校验本地约定的名称模式（`a-z`、`0-9`、连字符，且以字母开头）以及 12 000 字节的大小上限。

## Notes

Host 服务是 `@deepseek-ai/dsh-api-session-controller` 中的 `SessionSkillCatalog`，以 `skills` Remote 命名空间暴露。启用状态持久化在 `<dshHome>/skills.json` 中，并在每次读取目录时应用到技能注册表，因此模型与输入框始终一致。
