# Milestone history standard

**Status: Current — Normative**

This file governs work classification, milestone records, closeout evidence, chronology, and final-head recording. The separate [workflow-improvement family](workflow-improvements/README.md) is GitHub's canonical but non-controlling record of reusable process observations and promotion rationale. Ordinary implementation, testing, deployment, and closeout tasks do not read that family unless explicitly scoped to workflow improvement, material recurrence, or governance promotion.

## Work classification and proportional closeout

Apply closeout requirements proportionately. Launch classification is separate from significance and closeout burden, but the small-and-clear path is limited to qualifying non-patch work with no production release or delegated merge or deployment authority implicated. Every patch waits for owner launch approval. Codex may recommend reclassification when scope grows materially, but the product owner approves it when governance, scope, closeout burden, or release significance changes.

### Patch

A bounded correction that restores intended behavior without a new feature or major release boundary. It normally requires focused validation, relevant documentation review, Issue or follow-up capture, changelog review, and deployment disposition. A patch normally does not require a milestone folder.

### Feature or enhancement

A meaningful change within one or more subsystems. It normally requires a full documentation-impact review, current-state and changelog review, Issue and backlog disposition, and acceptance evidence where useful. Create a milestone record only when the work has meaningful release, audit, migration, or governance value.

### Milestone

A major release, migration, architecture change, locked baseline, or independently significant body of work. It normally requires the complete checklist below, including `CLOSEOUT.md`, `ACCEPTANCE_EVIDENCE.md`, `ARTIFACT_MANIFEST.md`, exact SHA and pull request, deployment status, checksums where meaningful, supersession review, Issue and backlog reconciliation, current-state and changelog updates, repository-structure review, and a tag or release where appropriate.

## Evidence chronology and final-head verification

For production-requiring work, keep evidence in the order it was actually established:

1. initial review or validation;
2. corrections;
3. post-correction validation;
4. implementation-candidate publication;
5. exact-head independent acceptance when required before first release;
6. merge and deployment under the applicable authority;
7. bounded live corrections, redeployments, or rollback;
8. live-result-candidate identification and cumulative independent review;
9. owner live inspection and explicit completion acceptance; and
10. formal closeout.

Evidence proves only the state that existed when it was gathered. Pre-correction checks, reviews, screenshots, or reports cannot validate later corrections; rerun or repeat the relevant verification after the change.

Do not require a file inside a commit to contain that same commit's final published SHA. The final commit does not exist until the file content is fixed. Record final-head verification in the published pull request's acceptance evidence, a later repository-acceptance record, or post-merge closeout evidence. When a source and platform rematerialize equivalent commit content under different SHAs, preserve both identities and the verified relationship rather than rewriting chronology.

## Definition of Done and closeout checklist

Use this checklist for every material milestone and adapt it proportionately for smaller changes. For production-requiring work, keep five states distinct: **implementation candidate** (validated work in a confirmed Draft PR awaiting independent acceptance); **implementation accepted for first live release** (exact-head independent acceptance for a qualifying enhancement or milestone); **repository accepted** (the applicable pull request is explicitly approved and merged); **live result candidate** (the cumulative deployed state and evidence are ready for final review and owner inspection); and **operationally closed** (cumulative review, owner live inspection and explicit completion acceptance, verified deployment or rollback, cleanup, and durable follow-up are reconciled). Merge alone does not establish production state, and operational closure for that work never precedes owner live inspection and explicit acceptance.

For work requiring no deployment or live-app inspection, implementation acceptance and operational closeout may occur together after the owner explicitly accepts the result.

### 1. Scope and implementation record

Record the work classification, objective and approved scope, branch, pull request, base and final commits, implementation summary, files and subsystems changed, explicit out-of-scope items, and approved scope changes.

### 2. Validation and acceptance

Record automated tests, static checks, build results, schema or contract validation, security or negative tests, manual verification, production verification under the applicable class-based authorization, known test gaps, and acceptance status as candidate, independently accepted, live candidate, owner accepted, conditional, or rejected. Never claim deployment, write success, cleanup, rollback, or production acceptance without direct confirmation.

Material acceptance evidence for features, milestones, and closeouts distinguishes locally run checks from CI-enforced checks; scripted browser assertions from direct exploratory operation; screenshots generated from screenshots actually inspected; material fixture scenarios represented from those intentionally omitted; residual uncertainty; and production-acceptance matters. State the limited claim established by each material fixture. Artifact generation, emulator success, deployment, or owner acceptance must not be presented as proof of untested variation.

### 3. Documentation-impact review

Review and record the disposition of:

- root [README.md](../../README.md);
- [AGENTS.md](../../AGENTS.md);
- [docs/START_HERE.md](../START_HERE.md);
- [docs/CURRENT_PROJECT_STATE.md](../CURRENT_PROJECT_STATE.md);
- relevant files under [docs/app/current/](../app/current/), [docs/catalog/current/](../catalog/current/), and [docs/gpt/current/](../gpt/current/);
- [CHANGELOG.md](../../CHANGELOG.md);
- [docs/BACKLOG.md](../BACKLOG.md);
- ADRs, deployment documents, indexes, and reading-order documents; and
- [docs/archive/SUPERSESSION_REGISTER.md](../archive/SUPERSESSION_REGISTER.md).

For each affected document, update it, explain why no update is required, or propose an approved follow-up Issue.

### 4. Bugs, Issues, and future work

Review implementation, audits, tests, comments, and limitations for newly discovered bugs, defects, enhancements, cleanup, security concerns, documentation gaps, catalog or GPT gaps, architecture decisions, migration needs, operational risks, deferred decisions, and accepted limitations.

Classify each item as resolved in scope, proposed GitHub Issue, backlog context, accepted limitation, or not actionable. No known follow-up item may remain only in a task transcript or pull-request comment. Unless explicitly authorized, produce a proposed Issue register rather than creating Issues automatically.

The proposed register must include:

| Field | Required content |
|---|---|
| Title | Concise actionable title |
| Type | Bug, enhancement, cleanup, architecture, documentation, security, catalog, GPT, frontend, backend, or operations |
| Evidence | Reproduction, audit finding, test result, or source |
| Desired outcome | What should be true when resolved |
| Impact | User, data, security, maintainability, or operational impact |
| Priority | Proposed priority with rationale |
| Dependencies | Decisions, Issues, pull requests, or milestones |
| Readiness | Ready for Codex or needs product decision |
| References | Files, documents, commits, pull requests, or milestone records |

After product-owner approval, create only approved Issues and link them appropriately. Use [docs/BACKLOG.md](../BACKLOG.md) for enduring context and Issues for actionable work.

### 5. Current-project-state review

Update [docs/CURRENT_PROJECT_STATE.md](../CURRENT_PROJECT_STATE.md) only when the work materially changes architecture, technology, deployment state, GPT baseline, catalog baseline, tenancy assumptions, governance, major limitations, or reading order. Do not update it for every minor patch.

### 6. Changelog review

Update [CHANGELOG.md](../../CHANGELOG.md) for meaningful user-visible, architecture, API, schema, security, GPT, catalog, deployment, or governance changes. Do not use the changelog as a substitute for milestone evidence.

### 7. Milestone records

For a milestone, create or update `CLOSEOUT.md`, `ACCEPTANCE_EVIDENCE.md`, and `ARTIFACT_MANIFEST.md`.

- `CLOSEOUT.md` records objective, scope, branch, pull request, exact SHA, implementation summary, documentation changes, Issue and backlog disposition, deployment status, limitations, deferred work, supersession impact, and final acceptance.
- `ACCEPTANCE_EVIDENCE.md` records tests, useful commands, expected and actual results, manual verification, authorized production verification, discrepancies, and conditional acceptance items.
- `ARTIFACT_MANIFEST.md` records source artifacts, destinations, full checksums where meaningful, generated artifacts, omitted duplicates, archived or superseded sources, tag or release references, and intentionally omitted items with reasons.

Do not include a full repository ZIP by default.

### 8. Supersession and archive review

When a document, schema, prompt, package, or process is replaced, update [docs/archive/SUPERSESSION_REGISTER.md](../archive/SUPERSESSION_REGISTER.md), identify the replacement, classify the old source as fully superseded, partially migrated, historical only, or retained as evidence, update links and indexes, and avoid duplicate current authority.

### 9. Repository-structure review

Assess whether every new file has a clear home, duplicate current authority was created, folder names and indexes remain accurate, a new subsystem or document family needs governance, history remains separate from current documentation, any folder is obsolete or misleading, and moves broke links, prompts, manifests, or scripts.

Routine filing adjustments may be made within the approved architecture. Substantial reorganization requires a separate proposal and explicit product-owner approval.

### 10. Deployment disposition

Record exactly one:

- no deployment required;
- deployment required but not authorized;
- deployment authorized and pending;
- deployment completed and verified; or
- deployment failed or rolled back.

Implementation merge and deployment are separately controlled unless expressly combined by an applicable patch launch or first-live-release authorization. For production-requiring work, formal closeout remains blocked until cumulative independent review, owner live inspection, and explicit owner completion acceptance. Under [owner workflow](../OWNER_WORKFLOW.md), that acceptance ends production authority and automatically authorizes the fresh documentation-only closeout through guarded merge, verification, reconciliation, and operational closure; it does not authorize another deployment or live-data action. The non-live closeout exception above applies when neither deployment nor live-app inspection is required.

### 11. Final closeout report

State the work classification; what changed and was validated; documentation changes; current-state and changelog disposition; Issues created or proposed; backlog changes; milestone records created or updated; supersession and repository-structure impact; deployment status; unresolved discrepancies; final commit and pull request; and whether production state changed.

### 12. Closeout acceptance gate

A production-requiring milestone is ready to close only when approved scope is complete, validation is adequate, documentation is accurate, follow-up work is durably captured, current state and changelog are reconciled, milestone evidence is complete where required, supersession is recorded, repository structure remains coherent, deployment or rollback and marked-test cleanup are verified as applicable, unresolved items are visible and classified, the cumulative exact deployed state has received final independent review, and the product owner has inspected the live application and explicitly accepted completion. A non-live milestone follows the exception above and does not require inspection of an unchanged application.
