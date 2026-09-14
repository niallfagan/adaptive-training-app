# Workflow improvements

**Status: Current — Non-controlling process**

## Purpose and scope

GitHub is the canonical durable location for Strength AI workflow-improvement records. This family preserves reusable process observations, root-cause analysis, promotion decisions, authoritative destinations, and evidence that a lesson was adopted.

These records do not govern ordinary repository work. A promoted rule controls only through its final current authority, such as `AGENTS.md`, `docs/OWNER_WORKFLOW.md`, or a current subsystem document.

This family is explicitly not:

- a project-state tracker;
- a deployment ledger;
- a task closeout record;
- a backlog; or
- a source of operational commands.

Do not preserve current branch, pull-request, deployment, production, or repository-head status here except for the minimum historical evidence needed to understand an enduring process conclusion.

## Files

- [ACTIVE_OBSERVATIONS.md](ACTIVE_OBSERVATIONS.md) contains unresolved observations only.
- [archive/2026.md](archive/2026.md) contains implemented, rejected, superseded, or otherwise closed observations from 2026.
- Add later yearly archive files as needed. Split a year further only when file size or targeted retrieval quality materially requires it.

The [portable repository-governance starter kit](portable-starter-kit/README.md) is a non-controlling generalized derivative for adaptation in other projects. It is not part of ordinary Strength AI task reading, changes no current authority, and contains inert templates rather than active repository instructions.

## Observation statuses

- **Active — observe:** a genuinely new insight is being tested for recurrence or significance.
- **Ready to propose:** evidence and an owner decision support a focused governing-source change that has not yet been incorporated.
- **Implemented / adopted:** the lesson is incorporated into its final authority or established as an approved working practice.
- **Closed — no governing change:** the event was an execution miss, ordinary defect, temporary tool limitation, or case-specific issue.
- **Superseded:** later evidence or a later process replaced the formulation.
- **Archived evidence only:** retained solely for rationale, chronology, or recurrence comparison.

An archive entry is not pending merely because it mentions monitoring, later evidence, or recurrence.

## What qualifies as a new observation

Add an active observation only for:

- a genuinely new reusable workflow insight;
- material recurrence suggesting that an adopted rule is ineffective or incomplete; or
- a high-risk single occurrence that may justify immediate codification.

Do not log ordinary defects, isolated execution misses already covered by current rules, successful use of an existing safeguard, or task-specific inconvenience without a broader process implication.

## Root-cause distinctions

Classify the cause before proposing more governance:

| Root cause | Normal response |
|---|---|
| Instruction gap | Consider a focused authority change after promotion review. |
| Execution miss | Correct practice; do not automatically add governing text. |
| Tool limitation | Route to a capable environment and record only durable implications. |
| Routing failure | Make the actor, action, authority, target, and evidence explicit. |
| Review finding | Correct the active work when its baseline and scope remain valid. |
| Reporting mismatch | Verify and report authoritative published state separately. |
| Ordinary defect | Fix and validate it without converting it into governance. |

## Promotion review

Before promotion, determine:

1. whether the issue recurred or one occurrence is serious enough to codify;
2. whether it is an instruction gap rather than an execution miss or temporary limitation;
3. whether a standing practice solves it without new governing weight;
4. whether the proposed rule is durable across tool changes;
5. whether an existing authority already covers it;
6. the single narrowest authoritative destination;
7. what duplicate or obsolete wording should be removed; and
8. what evidence would show the change improved later work.

Promotion requires explicit product-owner approval. Once approved, Codex maps every material requirement to one final authority or records an exclusion rationale, reconciles against the latest canonical GitHub files, removes conflicting guidance, and moves the observation from the active register to the applicable yearly archive.

## Targeted retrieval and chat-local working delta

Ordinary Codex tasks do not read these files. Use them only for an explicitly scoped workflow-improvement task, investigation of material recurrence, or governance promotion.

A relevant chat reads this procedure and `ACTIVE_OBSERVATIONS.md`, then retrieves only the observations relevant to that chat and any closely related archived item needed to avoid duplication or contradiction. Do not copy the complete archive into the chat.

Maintain one temporary chat-local file, normally `STRENGTH_AI_WORKFLOW_IMPROVEMENT_WORKING_DELTA.md`, containing only:

- canonical paths and GitHub commit read;
- observation IDs being added or changed;
- relevant existing text;
- proposed additions, revisions, decisions, or status changes; and
- proposed authoritative destinations.

Overwrite the same delta during the chat. Untouched active observations and archived history remain only in GitHub.

At a meaningful checkpoint or before chat closeout, explicitly determine whether a delta exists. Synchronization requires explicit owner approval; do not synchronize automatically. Recommend whether to synchronize approved changes, leave the analysis open, or close/archive specified observations. If no delta exists, no workflow-log decision is required.

At synchronization, Codex reads the latest canonical files and approved delta, reconciles intervening changes, applies only approved updates, and adjusts the active register and yearly archive. Required non-image delta files use the temporary reference-input procedure in [owner workflow](../../OWNER_WORKFLOW.md).
