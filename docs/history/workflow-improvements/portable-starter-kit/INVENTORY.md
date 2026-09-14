# Package inventory and export contract

**Status: Non-controlling derivative/reference.** The repository package is authoritative only as the source of this reference kit. Nothing here is Strength AI operational policy.

## Exact source inventory

All 17 files below belong to the transfer package. Relative links resolve inside this package. Source-repository locators in SOURCE_MAP are plain text because access to the private source is optional. No source governance documents, application files, binaries, logs or session artifacts are bundled.

| Path | Purpose | Receiver disposition |
|---|---|---|
| [README.md](README.md) | Entry point and receiving-agent brief | Read first; keep as reference |
| [ADAPTATION.md](ADAPTATION.md) | Stage selection, worksheet, minimal installation and trial | Adapt decisions, not the whole document as policy |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Roles, authority placement and rationale | Reference |
| [WORKFLOW.md](WORKFLOW.md) | Baseline, authorization, publication, review, states and optional release | Reference; select policy in the receiver |
| [EVIDENCE.md](EVIDENCE.md) | Proportional validation, traceability, adversarial review and follow-up | Reference |
| [LESSONS.md](LESSONS.md) | Failure modes and generalization limits | Reference |
| [SOURCE_MAP.md](SOURCE_MAP.md) | Pinned provenance and G01–G20 coverage | Retain with reference kit; not required as receiver governance |
| [INVENTORY.md](INVENTORY.md) | Exact file set and export procedure | Retain with transfer |
| [VALIDATION.md](VALIDATION.md) | Reusable package and adaptation checks | Apply to the selected adaptation |
| [templates/AGENTS.md.template](templates/AGENTS.md.template) | Lean repository execution instructions | Adapt to root AGENTS.md |
| [templates/SCOPED_AGENTS.md.template](templates/SCOPED_AGENTS.md.template) | Directory-specific differences | Optional scoped AGENTS.md |
| [templates/OWNER_WORKFLOW.md.template](templates/OWNER_WORKFLOW.md.template) | Roles, launch, authority and lifecycle policy | Optional; README policy is sufficient initially |
| [templates/DOCUMENTATION_AUTHORITY.md.template](templates/DOCUMENTATION_AUTHORITY.md.template) | Rule owners, status, conflict and supersession | Optional; README ownership map initially |
| [templates/TASK_BRIEF.md.template](templates/TASK_BRIEF.md.template) | Outcome/authority-specific launch input | Fill per task; not necessarily a repository file |
| [templates/ACCEPTANCE.md.template](templates/ACCEPTANCE.md.template) | Consequential requirement/implementation/proof record | Optional working or durable evidence |
| [templates/PRODUCTION.md.template](templates/PRODUCTION.md.template) | Isolation/release/recovery policy form | Omit without production; not executable safeguards |
| [templates/HANDOFF.md.template](templates/HANDOFF.md.template) | Evidence, documentation and follow-up dispositions | Fill proportionately |

## Export and integrity

Export the entire package directory from a final validated committed revision, preserving these filenames and relative paths beneath one `codex-repository-governance-starter-kit/` folder. Do not rename the inert templates during export. Do not include the parent workflow-improvement family, repository `.git`, or untracked working files. Keep the ZIP outside the repository; no binary needs committing.

One standard Git method is `git archive` with `--format=zip`, a chosen external output path, the prefix `codex-repository-governance-starter-kit/`, and a tree selector formed from the **actual validated commit** plus this package's repository path. Run it only after verifying the selected tree; do not use a remembered HEAD or assume a dirty working tree is represented. Source tree selectors and filesystem paths are separate arguments and must be quoted correctly for the host shell.

Git archive can apply working-tree conversions. For this text-only kit, use command-local `git -c core.autocrlf=false -c core.eol=lf archive ...` to prevent host line-ending conversion without changing persistent Git settings. Check applicable attributes for other export/conversion rules. Byte comparison remains the deciding check: do not normalize away a mismatch or claim parity merely because text looks equivalent.

Compare the archive's non-directory entry list against this inventory. For each entry compare its uncompressed bytes and SHA-256 against the corresponding committed Git blob, not merely a filename or modification time. Reject unexpected, duplicate, absolute or parent-traversing paths and active instruction filenames. Recheck internal links in the extracted directory outside the repository. Record the archive SHA-256, full source commit, package tree identity, path inventory and validation results in a companion export receipt outside that source commit. This avoids a self-referential final-hash requirement.

Transfer filename: `codex-repository-governance-starter-kit.zip`. The companion handoff records the source revision; receivers should preserve that receipt rather than treating a filename as identity. If the source changes after export, rerun relevant validation and regenerate/verify the ZIP. Receiving-project adaptations are new source owned by that project, not automatic upstream kit updates.
