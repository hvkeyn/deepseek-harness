---
description: "Skills management tab in Web Plugins settings: list local skills, enable or disable them without deleting files, add a new one, and remove a user skill."
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-settings-skills

English | [中文](README.zh.md)

## Summary

The package contributes one tab to the Settings Plugins section and a Skills page to the left panel. It reads the `skills` Remote's management catalog (which includes skills withheld from the model), toggles a skill through `skills/setEnabled`, writes a new skill into `<dshHome>/skills` with `skills/create`, and deletes only files under that root with `skills/remove`. Project skills stay read-only here because their files belong to a repository.

## Table of Contents

- [What the tab shows](#what-the-tab-shows)
- [Notes](#notes)
- [Dev Note](#dev-note)

-----

<a id="what-the-tab-shows"></a>
## What the tab shows

- every catalog skill with its name, description, and instruction-file path;
- a switch per skill; turning it off withholds the skill from the model tool and the `/` suggestions while the file stays in place;
- a mode switch between on-demand use and attaching every enabled skill automatically;
- a remote catalog section that installs or updates published skills, and an import form for local files, directories, and zip archives;
- an add form validating the local contract's name pattern (`a-z`, `0-9`, hyphen, starting with a letter) and the 12 000-byte size limit.

<a id="notes"></a>
## Notes

The Host service is `SessionSkillCatalog` in `@deepseek-ai/dsh-api-session-controller`, exposed as the `skills` Remote namespace. Enablement persists in `<dshHome>/skills.json` and is applied to the skill registry on every catalog read, so the model and the composer always agree.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
