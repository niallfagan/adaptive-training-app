# Strength AI Workflow Improvement Observation Log

**Document identity:** Stable working log  
**Created:** July 23, 2026  
**Last updated:** July 28, 2026  
**Status:** Active non-controlling migration source. The canonical GitHub workflow-improvement document family has not yet been established; this chat-local file is the approved source for the initial governance promotion.  
**Source baseline:** Consolidated from the former versioned snapshot lineage through v1.11.  
**Current process-analysis baseline:** *Strength AI Project Orientation* v1.1, *Strength AI ChatGPT Project Operating Playbook* v1.1, and the current repository governance authorities. This log intentionally does not track current task, pull-request, deployment, production, or repository-head status.

## Purpose

This document has two deliberately separate functions:

1. The **active register** records genuinely new workflow observations that arise after the completed July 25–26 governance and browser-evidence promotions.
2. The **closed archive** preserves the earlier lessons, rationale, implementation destinations, and evidence showing how they were resolved.

This log is intentionally **not authoritative**. Current product, technical, governance, backlog, and operational authority remains in the private GitHub repository and the current approved Project sources. Nothing recorded here independently authorizes work or changes an existing rule.

**Scope boundary:** This log records reusable workflow observations and candidate process improvements. It is not a project-state tracker, deployment ledger, task closeout record, backlog, or source of operational instructions. Task-specific facts may be referenced only when narrowly necessary to establish the evidence for a reusable process conclusion.

The durable operating model should be a small canonical GitHub document family rather than one indefinitely growing file:

- `docs/history/workflow-improvements/README.md` — process, authority, statuses, chat-delta procedure, synchronization, and archive rules;
- `docs/history/workflow-improvements/ACTIVE_OBSERVATIONS.md` — only unresolved observations; and
- `docs/history/workflow-improvements/archive/YYYY.md` — implemented, rejected, superseded, or otherwise closed observations by year.

A relevant chat should retrieve only the canonical procedure, the active-observation index, the observations relevant to that chat, and any closely related implemented observation needed to avoid duplication or contradiction. It should create one temporary working delta containing only new or changed material. The delta is synchronized to GitHub only at an owner-approved checkpoint or closeout decision; it is not a full duplicate of the canonical history and is not published as a new File Library item after every revision.

## Status rule

Every item in this document must have one of these explicit states:

- **Active — observe:** a new insight is being tested for recurrence or significance.
- **Ready to propose:** evidence and an owner decision support a focused governing-source change, but the change has not yet been incorporated into its authoritative destination.
- **Implemented / adopted:** the lesson has been incorporated into its authoritative destination or established as an approved working practice.
- **Closed — no governing change:** the observation was resolved as an execution miss, ordinary defect, temporary tool limitation, or case-specific issue.
- **Superseded:** later evidence or a later process replaced the earlier formulation.
- **Archived evidence only:** retained solely for rationale, chronology, or recurrence comparison.

No archived item is pending merely because it mentions future revalidation, monitoring, or recurrence. Those phrases describe how to evaluate later evidence; they do not create an open task.

## Promotion decisions finalized — July 28, 2026

The owner has approved promotion of all six current observations into the appropriate Project and repository authorities. None should remain merely `Active — observe`.

| Observation | Promotion decision |
| --- | --- |
| 1. Canonical GitHub workflow-improvement process | Promote now using the canonical document-family and chat-working-delta model. |
| 2. Non-image source-file handoff | Promote now: whenever a Codex handoff requires a non-image source file that is not already available on the starting repository branch, place it on a temporary private GitHub reference branch. Images may use the normal image handoff; secrets and GitHub-inappropriate material must never be placed on the branch. |
| 3. UI source-artifact authority | Promote now: aim to provide a runnable HTML/CSS prototype with required assets as the normal UI reference. Screenshots may supplement it or serve as an explicitly justified practical alternative; when both exist, the source prototype outranks derivative screenshots. |
| 4. Full prompts and owner-facing handoffs | Promote now using the accepted default/exception, starting-branch, owner-action, and full-prompt-rewrite rules. |
| 5. Emulator fixtures versus production test workouts | Promote now into the relevant test-data and owner-workflow authorities. |
| 6. Codex Desktop default and limited Cloud role | Promote now using the three approved Cloud-only categories and explicit owner signaling. |

These are promotion decisions, not governing rules by themselves. They become controlling only when incorporated into the approved Project sources or merged repository authorities.

## Instructions for future chats

- Read the canonical workflow-improvement `README.md` and `ACTIVE_OBSERVATIONS.md` first.
- Retrieve only the observations relevant to the chat and any closely related implemented observation needed to avoid duplication or contradiction.
- Do **not** import the complete archive by default.
- Treat only entries in `ACTIVE_OBSERVATIONS.md` as candidates for current analysis or future promotion.
- Consult archived material only for targeted history, rationale, implementation evidence, or evidence that an adopted rule has materially recurred.
- Add an active observation only for a genuinely new insight, a material recurrence, or evidence that an adopted rule is not working.
- Do not log ordinary defects, isolated execution events already covered by current rules, or successful application of an existing safeguard unless they expose a broader process gap.
- Do not maintain current task, PR, deployment, production, or repository-head status in the workflow-improvement system. Preserve only the minimum task-specific evidence needed to support an enduring process lesson.
- Create one temporary chat-local working delta, normally named `STRENGTH_AI_WORKFLOW_IMPROVEMENT_WORKING_DELTA.md`.
- The working delta should contain:
  - the canonical GitHub paths consulted;
  - the GitHub commit or version read;
  - observation IDs being added or changed;
  - only the relevant existing text;
  - proposed additions, revisions, decisions, or status changes; and
  - proposed authoritative destinations.
- Untouched active observations and archived history remain only in GitHub.
- During the chat, overwrite the same working-delta file. Do not create a new filename or File Library item for every revision.
- At a meaningful checkpoint or before chat closeout, explicitly determine whether the chat contains a workflow-improvement working delta.
- When a working delta exists, do not synchronize it automatically. Ask the owner what to do and provide a specific recommendation. Use substantially this closeout prompt:

  > This chat has a workflow-improvement working delta. My recommendation is to [synchronize these approved changes to the canonical GitHub workflow-improvement files now / leave the delta open because the analysis is still active / close or archive specified observations and then synchronize]. Should I proceed with that recommendation, leave the delta unchanged, or take another action?

- If no working delta exists, no log-specific closeout question is required.
- The assistant cannot act after a chat silently ends. The closeout question is therefore a required explicit decision point, not a background promise.

## Working-delta, synchronization, and archive protocol

### Current-chat working delta

- Stable filename: `STRENGTH_AI_WORKFLOW_IMPROVEMENT_WORKING_DELTA.md`
- Update method: overwrite the same chat-local file.
- Purpose: record only new or changed observations and proposed promotion decisions without copying the complete canonical history.
- Authority: non-controlling until promoted into an approved Project source or merged repository authority; the canonical workflow-improvement files themselves also remain non-controlling evidence and process-analysis records.

### Canonical GitHub document family

- `docs/history/workflow-improvements/README.md`
- `docs/history/workflow-improvements/ACTIVE_OBSERVATIONS.md`
- `docs/history/workflow-improvements/archive/YYYY.md`
- GitHub holds the durable editable source of truth and revision history.
- At synchronization, Codex reads the latest canonical files and the approved working delta, reconciles intervening changes, applies only the approved additions or revisions, and updates the active index or yearly archive as required.
- Record implemented observations with their final status, date, authoritative destination, and concise verification evidence.
- Do not turn the workflow-improvement files into a task-status tracker, deployment ledger, backlog, or source of operational commands.
- Do not routinely give the workflow-improvement files to Codex for ordinary implementation, testing, deployment, or closeout work. Use them only in an explicitly scoped process-improvement or governance task.

### Archive and scale

- Keep `ACTIVE_OBSERVATIONS.md` limited to unresolved items.
- Move implemented, rejected, superseded, and otherwise closed observations into the appropriate yearly archive.
- Maintain concise IDs and cross-references so a future chat can retrieve only relevant sections.
- Split a yearly archive further only when file size or retrieval quality materially requires it.

## Observations awaiting promotion

**Observation window begins:** July 26, 2026, after adoption of Project-source v1.1 and squash merge of PR #30.

**Current observations awaiting promotion:** Six. All are `Ready to propose`.

## Active observation 1 — Canonical GitHub workflow-improvement family, chat-local working delta, and File Library limits

**Date:** July 26–27, 2026  
**Project / PR / Issue:** ChatGPT Project source and workflow-log maintenance  
**Work type:** Non-controlling observation-log lifecycle  
**Outcome:** Clarified that the File Library is useful for retrieval but unsuitable as the canonical mutable home, and adopted a scalable GitHub document-family plus chat-local working-delta model with an explicit owner closeout decision.

| Field | Record |
| --- | --- |
| Friction or failure | Incremental revisions were published as separate versioned files because the assistant cannot overwrite or delete an existing File Library item. This created clutter and obscured the simpler need for one current log. A later discussion also exposed that “sync at chat end” cannot happen automatically because the assistant cannot detect a silent end and act afterward. |
| Existing safeguard | GitHub already provides stable paths and revision history, and the Project workflow already uses explicit owner approval for durable repository changes. The missing piece was a concrete working-copy and closeout protocol. |
| Root cause | Tool limitation plus lifecycle-instruction gap. |
| Scope | General ChatGPT Project operating process. |
| Candidate improvement | Establish the canonical GitHub document family at `docs/history/workflow-improvements/`: a process `README.md`, an `ACTIVE_OBSERVATIONS.md` file limited to unresolved items, and yearly archive files. A relevant chat retrieves only the procedure, active index, relevant observations, and any closely related implemented observation needed to avoid duplication. It creates one overwriteable working delta containing only new or changed material. At a meaningful checkpoint or before closeout, determine whether a delta exists and ask the owner what to do, accompanied by a specific recommendation. Synchronize only after the owner chooses. Do not use versioned File Library items as the normal revision mechanism. |
| Immediate practice | This file remains the migration source for the first governance promotion. After the canonical family is established, future chats should use `STRENGTH_AI_WORKFLOW_IMPROVEMENT_WORKING_DELTA.md`, containing only relevant additions or changes. Before closeout, ask whether to synchronize the approved delta, leave it open, or archive specified entries first. |
| Recurrence | Materially confirmed through several successive versioned Library files and follow-up clarification about chat closeout behavior. |
| Candidate destination | Project Operating Playbook closeout and working-delta guidance; `docs/history/workflow-improvements/README.md`; `ACTIVE_OBSERVATIONS.md`; yearly archive structure; minimal routing from `docs/history/README.md` and other indexes only where needed. |
| Promotion status | Ready to propose — the working practice is accepted by the owner and should be incorporated into the appropriate controlling Project source at the next approved synchronization. |

## Active observation 2 — Codex non-image source-file handoff through a temporary GitHub reference branch

**Date:** July 26, 2026  
**Project / PR / Issue:** Mobile Navigation Pilot; temporary branch `task-input/mobile-navigation-pilot-v1.1`  
**Work type:** Feature-design handoff / Codex task preparation  
**Outcome:** Established a working method for giving Codex HTML and other non-image source files without using the product owner as a manual file courier.

| Field | Record |
| --- | --- |
| Friction or failure | The Codex task interface accepted images but not ordinary document files. The private GitHub Actions artifact handoff solved Codex-to-Project evidence transfer, but it was not proven as a reverse Project-to-Codex input channel. |
| Existing safeguard | Current Project guidance says to prefer repository sources or paste relevant raw text when Codex cannot accept a document attachment. That guidance did not define a repeatable temporary-branch workflow for source artifacts that should not become part of the implementation PR. |
| Root cause | Tool limitation plus routing gap. |
| Scope | General operating process and possibly repository-owner workflow. |
| Candidate improvement | Whenever a Codex handoff requires any non-image source file that is not already available on the starting repository branch, place it on a temporary private GitHub reference branch. Create the branch automatically from verified current `main` as a routine, reversible setup action; place only the required files under a clearly marked `task-inputs/...` path; record the exact branch, commit, paths, and blob SHAs; direct Codex to inspect those references and root implementation work at the verified parent `main` commit in the same task; keep the reference-only commit and files outside the implementation branch ancestry, diff, and PR; and delete the temporary branch after merge or abandonment. Images may use the normal image handoff. Secrets and material inappropriate for GitHub must never be placed on a reference branch. |
| Immediate practice | Before handoff, ensure every required non-image file is current, then create and populate the temporary read-only task-input branch from verified current `main` without asking the owner for separate authorization. Tell Codex how to verify each file, the authority relationship among the task brief and reference artifacts, and that implementation must be rooted at the verified parent `main` commit rather than the reference-only commit. Do not use this mechanism for secrets or GitHub-inappropriate material. |
| Recurrence | First completed use; highly likely to recur in future UI and document-informed work. |
| Candidate destination | Project Operating Playbook Codex-input guidance and `docs/OWNER_WORKFLOW.md`. |
| Promotion status | Ready to propose — the owner has approved this as the standard non-image source-file handoff rule. |

## Active observation 3 — Source prototypes outrank derivative screenshots

**Date:** July 26, 2026  
**Project / PR / Issue:** Mobile Navigation Pilot HTML and generated PNG handoff  
**Work type:** UI product-definition and implementation handoff  
**Outcome:** Rejected a defective generated PNG and established the source HTML as the controlling visual reference.

| Field | Record |
| --- | --- |
| Friction or failure | A PNG rendered from the approved HTML showed navigation icons crossing the top of the bottom bar, while the HTML itself did not. Supplying the PNG to Codex would have introduced false visual authority and potentially caused incorrect implementation. |
| Existing safeguard | The product definition distinguished structural authority from broader aesthetic inspiration, but it did not explicitly rank source prototypes above derived renders when they conflict. |
| Root cause | Review finding and ordinary rendering defect, with a broader authority-placement lesson. |
| Scope | General UI handoff process. |
| Candidate improvement | Make a runnable HTML/CSS prototype with any required assets the default UI reference artifact. The ChatGPT Project should actively aim to create or obtain that source prototype before launching Codex. The current detailed UI-decision document controls accepted behavior, scope, accessibility, constraints, exceptions, and unresolved boundaries; the runnable source prototype controls demonstrated layout, spatial relationships, responsive behavior, and interaction intent; the Codex task brief states the authority hierarchy and implementation boundary. Screenshots may supplement the prototype or serve as an explicitly justified practical alternative when no usable source prototype exists, the state is not reasonably reproducible in standalone HTML, the reference is small or purely illustrative, or producing a prototype would be disproportionate. When both exist, the source prototype outranks derivative screenshots. |
| Immediate practice | Before a UI implementation handoff, update the decision document to the latest approved decisions and place it with the runnable source HTML/CSS/assets on the verified temporary reference branch. Require Codex to inspect the decision document and operate or render the source prototype directly. Use screenshots only as supplements or as an explicitly identified practical alternative. Keep final application screenshots as implementation evidence, not substitutes for the maintained decision document or source prototype. |
| Recurrence | First occurrence, but high likelihood in future UI workflows that generate screenshots from HTML. |
| Candidate destination | Project Operating Playbook UI-reference handoff guidance; `docs/OWNER_WORKFLOW.md` for the cross-system authority and exception rule where appropriate. |
| Promotion status | Ready to propose — the owner has approved the HTML-first UI-reference default and the screenshot exception rule. |

## Active observation 4 — Full-prompt rewrite threshold, starting-branch visibility, and owner-facing handoffs

**Date:** July 26–28, 2026  
**Project / PR / Issue:** Codex task preparation and owner handoff design  
**Work type:** Codex task preparation / owner workflow  
**Outcome:** Established a simpler owner-facing handoff model: ordinary Strength AI tasks assume Codex Desktop and `local-adaptive-training-app`; every handoff states the starting branch and any manual action required of the owner; environment or project is stated only when it is an exception.

| Field | Record |
| --- | --- |
| Friction or failure | Substantial changes to a long Codex prompt were initially delivered as partial edits, forcing the owner to reconcile additions and deletions manually. Later discussion also showed that routine environment and “publication expected” labels could become repetitive or misleading: the owner needs to know what to open, which branch to start from, and what action the owner must take—not to infer or constrain Codex’s internal engineering workflow. |
| Existing safeguard | The Playbook requires a complete Codex brief in one pasteable block and actor-explicit handoffs, but it did not yet define the practical prompt-rewrite threshold or the concise default/exception model for owner-facing Codex handoffs. |
| Root cause | Execution miss plus a durable usability and routing clarification. |
| Scope | General operating process for ChatGPT Project-to-owner-to-Codex handoffs. |
| Candidate improvement | Permit a user-applied prompt patch only for one tiny, unmistakable sentence change. When changes are substantial, affect multiple locations, alter task setup or authority, or require additions plus deletions, rewrite and return the entire prompt exactly as it should be pasted. For owner-facing handoffs, treat Codex Desktop in `local-adaptive-training-app` as the unstated default. Every handoff must state the **starting branch** and any **manual action the owner must take**. Mention the environment or project only when it differs from the default; when Cloud is intended, state prominently **USE CODEX CLOUD FOR THIS TASK** and briefly explain why. Do not use an owner-facing “publication expected” rule to govern whether Codex may branch, commit, push, or open a PR; those execution choices belong inside the Codex prompt. Mention GitHub publication in the handoff only when the owner personally must perform, inspect, approve, or return something. |
| Immediate practice | Give the owner one complete paste-ready prompt for substantial changes. Outside the prompt, state the starting branch and any owner action required. Omit the ordinary Desktop/project defaults. State Cloud or another project only as an explicit exception. Keep Codex execution and publication instructions inside the task prompt, and keep merge, deployment, and live-data authorizations separate. |
| Recurrence | Repeated owner burden from partial prompt editing and repeated clarification of environment, branch, publication, and owner-action labels show this is a general handoff-design issue rather than a one-off wording preference. |
| Candidate destination | Project Operating Playbook “Prepare the Codex brief” and owner-handoff sections; `docs/OWNER_WORKFLOW.md` for the cross-system default/exception and owner-action rule. |
| Promotion status | Ready to propose — the owner has explicitly accepted the default/exception model and the separation between owner-facing instructions and Codex execution instructions. |

## Active observation 5 — Separate emulator fixtures from owner-created production test workouts

**Date:** July 26, 2026  
**Project / PR / Issue:** Mobile Navigation Pilot browser validation; owner-only test-workout capability from PR #25  
**Work type:** UI implementation validation / test-data governance  
**Outcome:** Clarified that Codex browser testing should normally use deterministic emulator fixtures, while owner-created production test workouts use a separate authorized loader and cleanup path.

| Field | Record |
| --- | --- |
| Friction or failure | The UI task required several workout states, raising uncertainty about whether Codex should create test workouts through the app, how exercise identities should be chosen, how `isTestWorkout` should be assigned, and who cleans up afterward. Without an explicit distinction, a prompt could accidentally blur disposable emulator fixtures with owner-controlled production test workouts or encourage invented exercise names. |
| Existing safeguard | `docs/app/current/LOCAL_BROWSER_TESTING.md` already requires the production-isolated emulator workflow, fixed synthetic identity, deterministic synthetic workout data, reset-before-run behavior, and no production or genuine account access. The owner-only Test Workout Loader separately assigns `isTestWorkout: true` outside the submitted workout JSON and deletes only strict-true-marked workouts. |
| Root cause | Authority-routing clarification across two valid but different test-data pathways. |
| Scope | Durable repository governance for Codex test-data creation, validation, marking, reset, and cleanup. Task prompts should not redefine the recurring procedure. |
| Candidate improvement | Define two separate pathways in authoritative GitHub sources. **Codex implementation testing:** use repository-approved emulator fixtures only; extend them when needed; use canonical `exerciseId` plus the matching current catalog name/snapshot rather than invented identities; assign `isTestWorkout: true` only inside trusted fixture construction when a marker is useful; reuse fixtures through a coherent debugging or acceptance iteration cycle instead of deleting and recreating them after every individual check; perform a deterministic clean reset before a final acceptance run when required; complete teardown and leave no retained emulator state at task closeout; never access production. **Owner production acceptance:** use the owner-only Test Workout Loader; never include or infer `isTestWorkout` in a GPT/import payload; only the trusted loader assigns strict boolean true; a marked production test workout may remain temporarily across closely related acceptance iterations when that saves setup time, but it must be deleted through the owner cleanup UI once that acceptance cycle is complete and before production acceptance or task closeout is declared complete. Cleanup eligibility uses the strict marker rather than name, source, status, or date heuristics. |
| Immediate practice | Promote the recurring procedure into GitHub. `AGENTS.md` should direct Codex to the authoritative test-data rules; `docs/app/current/LOCAL_BROWSER_TESTING.md` should specify fixture construction, catalog identity, marker handling, reuse during an iteration cycle, clean-reset timing, final teardown, and absence of retained emulator state; `docs/OWNER_WORKFLOW.md` should preserve the separate owner-only production loader, temporary reuse across a bounded acceptance cycle, and required cleanup before acceptance/task closeout. Ordinary Codex prompts should simply require compliance with current repository authorities. Add task-specific instructions only when a task has an exceptional test-data requirement not already covered. |
| Recurrence | Expected to recur across many UI and lifecycle tasks; prompt-by-prompt restatement would create drift and inconsistency. |
| Candidate destination | `AGENTS.md`, `docs/app/current/LOCAL_BROWSER_TESTING.md`, and `docs/OWNER_WORKFLOW.md`. The Project Operating Playbook needs only the stable high-level distinction between emulator testing and separately authorized production/live-data actions. |
| Promotion status | Ready to propose — the owner has approved promotion into the repository test-data and owner-workflow authorities. |

## Active observation 6 — Codex environment routing, cloud publication risk, and durable local execution

**Date:** July 27–28, 2026  
**Project / PR / Issue:** Repeated Codex cloud repository-writing failures followed by successful persistent local recovery  
**Work type:** Codex environment selection / publication reliability / iterative validation  
**Outcome:** Established Codex Desktop as the default Strength AI execution environment for durable engineering, while limiting Codex Cloud to three narrow analytical roles.

| Field | Record |
| --- | --- |
| Friction or failure | Temporary cloud workspaces completed substantial engineering and local validation but repeatedly failed before creating a durable GitHub branch or pull request. Retrying did not preserve the prior workspace. By contrast, a persistent local repository supported iterative fixes, emulator/browser validation, early durable publication, and completion without losing work. |
| Existing safeguard | Current workflow already distinguishes local and published identity, requires truthful publication reporting, uses dedicated branches and draft PRs, and supports production-isolated emulator/browser testing. It did not yet state a stable default environment or limit Cloud to tasks whose value does not depend on durable publication. |
| Root cause | The exact platform defect remains unproven, but the evidence indicates a cloud finalization/publication reliability problem rather than an application, Firestore, Firebase, or Google Cloud production defect. Environment selection had also been treated too much as a task-size judgment instead of a durability, iteration, and validation judgment. |
| Scope | General Strength AI routing for Codex Desktop versus Codex Cloud. |
| Candidate improvement | Use Codex Desktop in the existing local Strength AI project as the default for repository-writing, debugging, emulator/Playwright work, repeated test-fix cycles, and any task whose value would be lost without a durable branch or PR. Use Codex Cloud only for: **(1)** read-only repository investigations, **(2)** independent clean-environment verification, and **(3)** parallel, disposable analysis where no publication is required. For durable repository-writing work, create a durable branch or draft PR before the longest validation phase whenever the task structure permits. Select the environment based on durability, iteration, and validation needs—not merely apparent task size. |
| Immediate practice | The owner assumes Codex Desktop and `local-adaptive-training-app` unless told otherwise. The ChatGPT Project must recognize the narrow Cloud cases and state prominently **USE CODEX CLOUD FOR THIS TASK**, with a brief reason, when one applies. Otherwise, do not repeat the default environment. Apply the owner-facing handoff rules in Active observation 4. Keep any investigation of the underlying cloud defect separate from ordinary project work. |
| Recurrence | Materially confirmed through repeated cloud failures at the durability boundary and successful completion of the same class of work in a persistent local environment. This is sufficient evidence for a routing rule even though the exact platform root cause remains unresolved. |
| Candidate destination | Project Operating Playbook for environment selection, owner-facing exception signaling, and recovery policy; `docs/OWNER_WORKFLOW.md` for the cross-system Desktop default and Cloud exception rule; `AGENTS.md` only where repository inspection shows Codex itself needs a narrow execution-side durability or checkpointing rule. |
| Promotion status | Ready to propose — the owner has explicitly accepted the Desktop default, the three Cloud-only categories, and the requirement that the Project identify Cloud exceptions prominently. |

### Template for a new active observation

**Date:**  
**Project / PR / Issue:**  
**Work type:** Patch / feature / milestone / controlling-document update  
**Outcome:**  

| Field | Record |
| --- | --- |
| Friction or failure | What caused delay, confusion, rework, or an unsafe temptation? |
| Existing safeguard | Did the current rules already address it? If so, did the safeguard work? |
| Root cause | Instruction gap, execution miss, tool limitation, routing failure, review finding, reporting mismatch, or ordinary defect? |
| Scope | General operating process, controlling-document procedure, or both? |
| Candidate improvement | State the smallest durable correction. |
| Immediate practice | What should be done now without changing governing sources? |
| Recurrence | First occurrence, repeated pattern, or high-risk single occurrence? |
| Candidate destination | Project source, `AGENTS.md`, `docs/OWNER_WORKFLOW.md`, `docs/history/README.md`, another governing document, or no durable update. |
| Promotion status | Active — observe / ready to propose / implemented / closed / superseded. |

### Promotion test for active observations

Before moving an active item into an authoritative source, ask:

1. Has the issue recurred in at least two representative projects, or is it serious enough that one occurrence justifies immediate codification?
2. Is the problem truly an instruction gap rather than a one-time execution error or temporary tool limitation?
3. Would a standing operating practice solve it without adding governing-document weight?
4. Is the proposed rule stated at the right level of abstraction to survive tool and interface changes?
5. Does an existing authoritative rule already cover it?
6. What is the single best authoritative home?
7. Can related duplication or obsolete wording be removed at the same time?
8. What evidence will demonstrate that the change improved later work?

# Closed archive — all entries through July 26, 2026 resolved

**Archive status:** Fully closed. No item in this section is pending.

**Closure events:**

- Governance-v9 milestone completed through PR #20.
- Initial-navigation implementation, deployment, and documentation closeout completed through PRs #21–#23.
- Project-source restructuring and repository-governance promotion completed through PR #24.
- Production-isolated local Firebase and Playwright capability completed through PR #28.
- Browser-validation operating rules completed through PR #29.
- Private GitHub browser-evidence handoff completed through PR #30.
- Project Orientation and Operating Playbook updated to v1.1 on July 26, 2026.

Everything below records closed historical evidence. It does not identify unfinished governance work.

## Root-cause distinctions — implemented analytical framework

**Final status:** Implemented as the standing interpretation framework in this log and reflected in current Project practice. No further promotion is pending.

| Root cause | Meaning | Normal response |
| --- | --- | --- |
| Instruction gap | No existing source clearly required the safer or more efficient behavior. | Consider a focused governing-source clarification after the promotion test. |
| Execution miss | The instruction already existed but was not followed. | Correct practice and prompts; do not automatically add more governing text. |
| Tool limitation | The selected environment could not perform or verify the action. | Route the action elsewhere and record only durable capability implications. |
| Routing failure | A known capability limit was ignored when assigning the next action. | Make the actor and required capability explicit at the handoff. |
| Review finding | Independent review correctly found a defect or discrepancy. | Correct it in the active task when the task still has the required baseline. |
| Reporting mismatch | Local preparation state was reported as though it were published state. | Verify and report the authoritative published identity separately. |
| Ordinary defect | A bounded implementation or documentation error occurred. | Fix and validate it; do not convert every defect into governance. |

## Closure index for all former candidate improvements

| Former candidate improvement | Final status | Authoritative destination or resolution | Closure evidence |
| --- | --- | --- | --- |
| Repository identity and baseline verification | Implemented / adopted | `AGENTS.md` | PR #24 |
| Capability-aware combined baseline evidence | Implemented / adopted | `AGENTS.md`; `docs/OWNER_WORKFLOW.md` | PR #24 |
| Fresh task after a merge changes the repository baseline | Implemented / adopted | Project Operating Playbook; `AGENTS.md`; `docs/OWNER_WORKFLOW.md` | Project-source v1.0/v1.1 and PR #24 |
| Pre-edit baseline gate | Implemented / adopted | `AGENTS.md` | PR #24 |
| Pre-publication ancestry, scope, and diff checks | Implemented / adopted | `AGENTS.md` | PR #24 |
| Local versus published identity distinction | Implemented / adopted | `AGENTS.md`; Project Operating Playbook | PR #24 and later PR reviews |
| Published-state reporting | Implemented / adopted | `AGENTS.md`; Project Operating Playbook completion-review rules | PR #24 |
| Capability preflight and routing | Implemented / adopted | Project Operating Playbook; `docs/OWNER_WORKFLOW.md` | PR #24 |
| Actor-explicit, authority-aware handoffs | Implemented / adopted | Project Operating Playbook; `docs/OWNER_WORKFLOW.md` | PR #24 |
| Owner-facing launch details, including fresh-task and draft-PR status | Implemented / adopted | Project Operating Playbook; `docs/OWNER_WORKFLOW.md` | PR #24 |
| Project-source versus repository-authority separation | Implemented / adopted | Project Orientation; Project Operating Playbook; `docs/DOCUMENTATION_AUTHORITY.md` | Two-source architecture and PR #24 |
| Codex non-image document-input limitation | Implemented as current capability practice; no pending task | Project Operating Playbook directs repository reference or pasted source text; later HTML handoff used a temporary GitHub reference branch | Project-source v1.1 and July 26 mobile-navigation workflow |
| Next-step continuity | Implemented / adopted | Project Orientation; Project Operating Playbook; `docs/OWNER_WORKFLOW.md` | PR #24 and Project-source v1.1 |
| Lifecycle-transition ownership | Implemented / adopted | Project Operating Playbook; `docs/OWNER_WORKFLOW.md` | PR #24 |
| Manual-deployment routing | Implemented / adopted | `docs/OWNER_WORKFLOW.md`; Project Operating Playbook | PR #24 |
| Critical-path discipline | Implemented as approved working practice; no additional governing text needed | Project Operating Playbook application and ordinary judgment | July 25 architecture decision |
| Product-effect classification | Implemented through existing governing guidance; no additional change needed | Project Operating Playbook and repository classification guidance | July 25 closure audit |
| External-link validation | Implemented / adopted | `AGENTS.md` | PR #24 |
| Requirement traceability for governing-document work | Implemented / adopted | `AGENTS.md`; Project Operating Playbook governing-document procedure | PR #24 |
| Governing-hierarchy contradiction, duplication, authority, cross-reference, and supersession sweep | Implemented / adopted | `AGENTS.md`; Project Operating Playbook | PR #24 |
| Evidence chronology | Implemented / adopted | `docs/history/README.md`; Project Operating Playbook | PR #24 |
| Prohibition on pre-correction evidence validating later corrections | Implemented / adopted | `docs/history/README.md`; Project Operating Playbook | PR #24 |
| No self-referential final-SHA requirement | Implemented / adopted | `docs/history/README.md`; Project Operating Playbook | PR #24 |
| Independent review of the actual published result | Implemented / adopted | Project Operating Playbook; `docs/OWNER_WORKFLOW.md` | PR #24 and later PR reviews |
| Autonomous Codex implementation and browser iteration | Implemented / adopted | Project Orientation v1.1; Project Operating Playbook v1.1; repository browser-testing authority | PRs #28–#30 and Project-source v1.1 |
| Proportional browser validation | Implemented / adopted | Project Operating Playbook v1.1; `AGENTS.md`; `docs/OWNER_WORKFLOW.md`; `docs/app/current/LOCAL_BROWSER_TESTING.md` | PR #29 and Project-source v1.1 |
| Private transient GitHub browser-evidence handoff | Implemented / adopted | GitHub Actions workflow and browser-testing authority; Project Orientation and Playbook v1.1 | PR #30 |
| Product owner should not be routine screenshot or evidence courier | Implemented / adopted | Project Orientation v1.1; Project Operating Playbook v1.1; `docs/OWNER_WORKFLOW.md` | PR #30 and Project-source v1.1 |

## Historical projects and final disposition

### Governance-v9 milestone

**Repository result:** PR #20 squash-merged; Issue #19 closed; no deployment required.  
**Final merge commit:** `8b7ac9d06049df151772a875d98471a63c44b333`  
**Final status:** Closed. Lessons were either promoted through the later two-source architecture and PR #24 or retained as archived evidence only.

### Initial-navigation enhancement and production closeout

**Repository result:** PR #21 squash-merged and deployed through Firebase Hosting; stale PR #22 closed unmerged as superseded; replacement PR #23 squash-merged.  
**Implementation and deployed SHA:** `c81d3776886d0d610beae21aa219ece48a5404e2`  
**Deployment run:** `30038379979`  
**Final documentation-closeout merge commit:** `add98c64da0e1b89ffff5556067479a050990207`  
**Final status:** Operationally closed. All lifecycle, baseline, routing, publication, and handoff lessons were implemented through the Project sources and PR #24.

### Project-source restructuring and repository-governance promotion

**Project-source result:** Replaced the former single v9 source with `STRENGTH_AI_PROJECT_ORIENTATION.md` and `STRENGTH_AI_CHATGPT_PROJECT_OPERATING_PLAYBOOK.md`.  
**Repository result:** PR #24 squash-merged.  
**Final merge commit:** `52e0fcbe2f4a8de1fbdd0c653f534bc3cdcc1ae5`  
**Validation:** GitHub Actions run `30108064740`; canceled first attempt correctly treated as absent evidence, successful retry accepted.  
**Final status:** Closed and implemented. No migration item remains open.

### Browser-validation and evidence-handoff promotion

**Repository results:**

- PR #28 added the production-isolated local Firebase and Playwright foundation.
- PR #29 established proportional browser-validation operating guidance.
- PR #30 added the private GitHub `Browser evidence` workflow, evidence tooling, exact artifact identity, three-day retention, and direct ChatGPT Project retrieval.

**PR #30 merge commit:** `e2602c0aa760cb73284098c17ef90848840b8c3e`  
**Final status:** Closed and implemented. The product owner is no longer the routine screenshot courier, and final evidence can be retrieved directly from private GitHub Actions artifacts when proportionate.

## Archived rules and settled conclusions

**Final status:** Implemented or intentionally retained as closed principles. None is pending.

- Do not reopen or broadly rewrite the two-source Project model in response to an isolated execution miss.
- Apply the adopted operating improvements through their authoritative destinations.
- Prefer focused clarification patches over broad governance rewrites.
- Keep this observation log non-controlling.
- Do not treat an execution miss as proof that more governing text is required.
- After a merge changes the repository baseline, do not reuse a stale task for a new repository-writing lifecycle phase.
- Treat authenticated published GitHub state as authoritative even when local preparation identities differ.
- Keep merge, deployment, production, live-data, and other controlled actions separately authorized while still presenting the next required action proactively.
- Keep transient browser evidence outside repository history unless a separately approved durable-evidence decision applies.
- Do not make the product owner a routine courier between Codex and the ChatGPT Project.

## Current authority map

This map records the completed architecture. It does not make this log authoritative.

| Current source | Governing domain |
| --- | --- |
| `STRENGTH_AI_PROJECT_ORIENTATION.md` | Stable Project identity, actors, owner context, authority boundaries, source-of-truth model, and the high-level ChatGPT–Codex relationship |
| `STRENGTH_AI_CHATGPT_PROJECT_OPERATING_PLAYBOOK.md` | ChatGPT-side task launching, capability routing, handoffs, browser-evidence review, lifecycle transitions, closeout, and governing-document change procedure |
| `AGENTS.md` | Mandatory repository-agent execution rules |
| `docs/OWNER_WORKFLOW.md` | Normative cross-system owner procedure, actor routing, approvals, browser-evidence handoff, deployment handoffs, and lifecycle transitions |
| `docs/app/current/LOCAL_BROWSER_TESTING.md` | Detailed local and GitHub browser-testing authority |
| `docs/DOCUMENTATION_AUTHORITY.md` | Ownership of each governing domain and conflict resolution |
| `docs/history/README.md` | Milestone and closeout evidence standards and chronology |
| `docs/history/workflow-improvements/` | Non-controlling workflow-improvement procedure, active-observation register, archived rationale, promotion status, and later effectiveness |

## Change history

The entries labeled v1.0–v1.11 below are the legacy snapshot lineage. Later entries record only material changes to the workflow-improvement model, not task, pull-request, deployment, production, or repository-head status.

| Identifier | Date | Change |
| --- | --- | --- |
| Promotion decisions finalized | July 28, 2026 | Approved promotion of all six current observations; adopted the canonical GitHub document-family and chat-working-delta model; established the standard temporary reference-branch rule for external non-image files; strengthened the HTML-first UI-reference rule; finalized owner-facing handoff defaults; approved the test-data authority split; and adopted Codex Desktop as the default with three limited Cloud roles. |
| Stable migration source | July 27–28, 2026 | Consolidated the former snapshot lineage into one chat-local migration source, clarified that workflow-improvement records are non-controlling and not a project-status ledger, and replaced full-log chat copies with a future working-delta procedure. |
| 1.11 | July 27, 2026 | Added a priority observation for single-task Codex reliability after two runs completed implementation locally but failed during final delivery. The two-stage plan is classified as tactical recovery only. The durable goal is one-task completion through Node 22 environment alignment, setup/tool-cache optimization, shorter authority-driven prompts, focused iteration plus one final acceptance run, concise reporting, and a controlled test of early durable draft-PR checkpointing; local Codex becomes the fallback if cloud tasks cannot checkpoint before finalization. |
| 1.10 | July 26, 2026 | Clarified test-data cleanup timing. Codex emulator fixtures may be reused through a coherent debugging or acceptance iteration cycle, followed by any required clean final reset and complete teardown at task closeout; they need not be deleted after every individual check. Separately authorized owner-created production test workouts may remain across closely related acceptance iterations but must be deleted through the strict-marker cleanup workflow before production acceptance or task closeout is declared complete. |
| 1.9 | July 26, 2026 | Added standing authorization for the ChatGPT Project to create and populate temporary task-input branches automatically as routine reversible UI-project preparation. Clarified that Codex should select the task-input branch when private-ref fetching is unavailable, then root implementation work at the verified parent `main` commit within the same task. |
| 1.8 | July 26, 2026 | Corrected the test-workout observation: recurring fixture creation, canonical exercise identity, test marking, reset, and cleanup rules belong in authoritative GitHub instructions for Codex rather than being restated in each task prompt. Prompts should reference repository authority and add details only for exceptional task-specific needs. |
| 1.7 | July 26, 2026 | Strengthened the normal UI handoff rule: update and provide the current detailed UI-decision DOCX together with source HTML/CSS/assets through the temporary GitHub reference branch; do not routinely provide PNG mockups derived from HTML. Added a fifth active observation distinguishing Codex emulator fixtures from owner-created production test workouts, including canonical exercise identity, trusted internal test marking, deterministic reset, and separate owner cleanup authority. |
| 1.6 | July 26, 2026 | Added four active observations: accurate File Library creation/replacement reporting; temporary GitHub reference-branch handoff for Codex non-image inputs; source prototypes outranking derivative screenshots; and the full-prompt rewrite plus explicit branch-selection rule. Also documented that ChatGPT revisions create a new Library item rather than overwriting or deleting the prior one. |
| 1.5 | July 26, 2026 | Audited every prior entry and removed ambiguous pending language; explicitly classified all earlier observations as implemented, adopted, closed, superseded, or archived evidence only; recorded completion of PRs #28–#30 and Project-source v1.1; reset the active register to none without adding a new observation. |
| 1.4 | July 25, 2026 | Established a hard July 25 governance cutover; created a top-level active register containing no current observations; moved all incorporated lessons, case studies, promotion evidence, and settled conclusions under a dated archive. |
| 1.3 | July 25, 2026 | Recorded the approved two-source Project architecture and promotion of Codex-relevant safeguards through PR #24. |
| 1.2 | July 23, 2026 | Added the initial-navigation deployment and closeout case study and separated instruction gaps, execution misses, tool limits, routing failures, review findings, and reporting mismatches. |
| 1.1 | July 23, 2026 | Added the Codex file-input constraint and the project-wide next-step continuity rule. |
| 1.0 | July 23, 2026 | Created from the governance-v9 milestone review. |
