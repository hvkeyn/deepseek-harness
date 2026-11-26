---
name: open-review
description: "Use this when a change needs a second, line-level review before it lands: run Open Code Review in delegation mode, apply its rule groups to the diff, and report findings with severity and evidence."
---

# Review a change with Open Code Review

Use this for a review that must be more than an opinion: a release diff, a risky refactor, or a branch someone else will merge. Open Code Review (`ocr`, Apache-2.0, Alibaba) selects the files and resolves its rule set; you perform the review with the model this session already uses. That is **delegation mode** — no second API key.

1. **Check the tool.** `pwsh` with `Get-Command ocr`. Absent means propose `npm install -g @alibaba-group/open-code-review` (or its `install.ps1`/`install.sh`) and stop until the user agrees. Report `ocr --version`.
2. **Pick the scope.** Workspace: `ocr delegate preview --format json`. Branch: `--from main` (merge-base to HEAD). Range: `--from main --to feature`. One commit: `--commit <sha>`. Add `--exclude` for generated paths (lockfiles, snapshots) rather than reviewing noise.
3. **Read the preview.** It returns `mode`, `merge_base`, and `reviewable_files[]` with status, insertions, and deletions. Keep the list; drop files you can prove are generated (`*.lock`, `dist/`, snapshots) and say so.
4. **Fetch the rules for those files.** `ocr delegate rule --from <ref> --format json <path...>` returns `groups[]`: a pattern, its files, and the rule text (dead code, `var`, `==`, `any`, null checks, XSS, injection, secrets, React hooks). The same flags as the preview keep the two consistent.
5. **Read the diff, then the file.** `pwsh` with `git --no-pager diff --no-ext-diff --no-textconv --no-color <merge_base>..<to> -- "<path>"`; for a new untracked file read the whole file; for context use `git --no-pager blame` or read the surrounding lines. Never review a hunk you have not seen in its file.
6. **Judge per line against the rules.** One finding per real defect: severity (`blocker` / `major` / `minor` / `nit`), the rule group it violates, `file:line`, what breaks, and the smallest fix. A clean file gets one line saying so — do not manufacture findings to look thorough.
7. **Verify before reporting.** A claim must be backed by code, a failing command, or a test. Run the narrow check (`pwsh` test/typecheck) for anything you call a blocker; if you cannot verify it, mark it `unverified` and say which command would settle it.
8. **Native mode is optional.** When the user has configured OCR's own provider (`ocr config provider`), `ocr review --format json --output result.json` adds the tool's own line comments. Treat them as a second opinion: merge, deduplicate, keep evidence, drop anything the code contradicts.
9. **Report** the scope, the files reviewed and skipped, findings by severity with evidence, checks run, and what remains unreviewed. Hand the user the fix list, not a wall of prose.

Pairs with `review` (verify a change works) and `diff-tour` (explain what changed); this skill supplies the second pair of eyes on the code itself.
