---
description: "Internet connection status chip in the Web session header: shows whether public internet endpoints are reachable, slow, or offline."
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-connection-status

English | [中文](README.zh.md)

## Summary

The package contributes one chip to the session header actions. It probes public internet connectivity endpoints in parallel every 30 seconds and shows whether internet access is online, slow, or offline, so a dropped or stalled link is visible in the conversation view.

## Table of Contents

- [Use this package](#use-this-package)
- [Notes](#notes)
- [Dev Note](#dev-note)

-----

<a id="use-this-package"></a>
## Use this package

The chip renders in the `conversation.session.header.actions` slot. It shows the localized online, slow, and offline labels from the `connectionStatus` locale namespace. The browser `offline` event and `navigator.onLine` mark the chip offline immediately; an offline or slow link does not block input.

<a id="notes"></a>
## Notes

The chip only observes internet reachability from the browser; it adds no Host endpoints, Session events, or model context. Outbound probes use `no-cors` requests and a short per-probe deadline.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
