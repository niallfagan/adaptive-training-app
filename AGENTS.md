# Repository instructions for agents


## Repository validation setup

- Functions shared sources must be synchronized before direct root TypeScript validation because the root `tsc --noEmit` check includes Functions source files that import generated/copy-synchronized modules under `functions/src/shared/`.
- `npm run lint` performs this automatically through the root `prelint` script.
- If direct typechecking or an interrupted validation run reports missing `functions/src/shared/*` modules, run this recovery command from the repository root before retrying:

```bash
npm --prefix functions run sync:shared
```

## Codex Outcome and Execution Standards

The rules in this file collectively form the **Codex Outcome and Execution Standards**. Ordinary task prompts invoke the standards once and supply the task-specific outcome, authority, variables, overrides, exclusions, launch stage, and delivery expectation; they do not restate standard procedure. Each category applies only when its underlying activity is relevant. The categories are navigation aids, not new task phases, mandatory report headings, authorization gates, or a second checklist:

- **Authorized and Verified Start:** repository identity, baseline, ancestry, working-tree scope, an applicable launch authorization, and a clean dedicated task branch for repository-writing work.
- **Correct and Bounded Result:** approved outcome, role and authority boundaries, implementation autonomy, scope control, and protected systems or data.
- **Proportionate Proof:** risk-appropriate validation, direct inspection where relevant, evidence limits, and subsystem-specific safeguards.
- **Durable and Accurate Publication:** task continuity and, when repository changes are required, final-diff and ancestry checks, intentional commit and push, and confirmed pull-request identity.
- **Accurate Documentation and Material Follow-up:** documentation impact, governing-source traceability, contradiction and duplication review, and durable classification of material actionable follow-up.
- **Controlled Completion:** completion-state accuracy and separate authority for merge, deployment, production, live data, destructive actions, and security-sensitive actions.

Apply **Reference-Input Integrity** only when a task uses temporary reference inputs. Detailed mechanics remain in the narrow authorities named below; the category names do not relocate or duplicate those mechanics.

## Core safety and operating rules

- Never work directly on `main`; use a dedicated branch and draft pull request.
- Never deploy without explicit authorization.
- The product owner owns product outcome, scope, acceptance, merge, and deployment authority. ChatGPT Project supports product definition, owner decisions, and independent review; it does not manage repository engineering. Codex owns repository investigation, technical planning, implementation, validation, debugging, necessary documentation, and delivery within the approved outcome.
- `Strength AI GPT` means the private workout-coaching GPT. Its locked behavior and approved Actions are product constraints Codex must preserve, not repository-engineering instructions or project-governance authority. Avoid an unqualified “GPT” where more than one actor could be meant.
- During documentation-only tasks, do not change application code, Firebase configuration, Firestore rules, catalog data, generated outputs, or production state.
- Keep `current`, `history`, and `archive` distinct. Archived material must name its replacement.
- Inspect implementation, validators, rules, tests, and configuration before asserting accuracy.
- Do not expose secrets or personal identifiers. Report discrepancies instead of guessing.
- Give the product owner plain-language, safe, concise, copy-paste-ready operational instructions. Group safe command sequences.
- Report files changed, checks run, unresolved conflicts, and limitations.
- Do not silently broaden approved scope. If safety or correctness requires a scope change, explain it and obtain product-owner approval.

## Repository identity and baseline gate

- Before any repository write, verify the repository identity, default branch, and exact required starting commit. New work normally begins from the latest verified `main` SHA unless the approved task names another baseline.
- After fetching current remote state, compare local `main`, `origin/main`, and the independently verified GitHub `main`. If the working tree is clean and local `main` is strictly behind `origin/main`—with no local-only commits and no divergence—Codex must automatically fast-forward local `main` using a fast-forward-only operation, then rerun repository identity, default-branch, ancestry, required-SHA, `HEAD`, and clean-working-tree verification. Continue without asking the product owner; a clean local `main` being behind is not by itself a blocker.
- Stop and report the precise blocker when the working tree is dirty; local `main` contains commits absent from `origin/main`; local and remote histories have diverged; GitHub `main` or `origin/main` does not equal the required starting SHA; repository identity or ancestry is uncertain; or the fast-forward-only operation fails. Do not use reset, rebase, force update, a non-fast-forward merge, or manual file modification as a substitute for safe normalization.
- Use a dedicated task branch rooted in that verified commit. A task-local branch may be named `work` or another environment-provided name; it does not need to be literally named `main` if its commit and ancestry are correct.
- Compatible combined baseline evidence is acceptable when one environment cannot perform every check: an authenticated GitHub-capable environment may verify the current `main` SHA while Codex verifies that its clean task checkout is at the identical SHA. Report both evidence sources and any limitation.
- Do not edit when repository identity, starting ancestry, or working-tree scope is materially unavailable, stale, dirty, or ambiguous. Resolve the baseline or report the precise blocker first.
- Read-only investigation may proceed without private-GitHub verification only when the product owner supplied an exact expected baseline, the clean checkout matches that SHA, no repository write will occur, and the limitation is disclosed. Repository-writing work still requires authenticated GitHub verification or compatible combined evidence that the checkout and independently verified GitHub `main` are the same SHA.

## Acceptance-first and risk-proportionate validation

Before implementing a material change, derive validation from observable acceptance criteria and credible failure or regression risks rather than from intended code paths alone. Codex independently selects the smallest combination of lower-layer, integration, browser, fixture, and exploratory evidence capable of falsifying the result, using representative positives, meaningful negatives, and only materially distinct content, structure, state, failure, accessibility, or viewport variations. Scale that evidence with the work's actual breadth, complexity, integration risk, and consequence of failure; do not impose fixed test counts, universal heavyweight layers, or ordinary-work matrices. A passing fixture establishes only the scenarios it represents, not the representativeness of untested variation. Record the validation strategy and material residual or production-only uncertainty for substantial features and milestones; small clear work may keep this reasoning brief. Owner input is required only when product behavior, acceptable limitations, release risk, or scope is genuinely ambiguous, not for routine technical test design.

For a milestone or comparably consequential substantial feature involving a persistent schema or migration boundary; a multi-path state machine or lifecycle; authentication, authorization, security, immutable ownership, a public API, a Strength AI GPT Action, or another backend contract; several integrated write and read surfaces; consequential data-loss, compatibility, or historical-truth risk; or a large acceptance source set, create and maintain an internal requirement-to-implementation-and-proof traceability map after launch approval and before substantial implementation. Connect each material approved behavior to its relevant domain, persistence, mutation, lifecycle, rendered, read-model, authorization, immutability, stale-write, falsifying-proof, status, and residual-uncertainty concerns. The map is an engineering instrument, not an owner deliverable or approval gate; an ordinary patch or bounded feature may use a brief checklist instead. For a milestone, the reconciled map normally becomes or feeds durable acceptance evidence.

Distinguish tests passing from acceptance coverage being established. A full-scope success claim requires every material approved behavior to have an implemented path across all relevant layers and credible evidence capable of falsifying it. Identify exact evidence locators proportionately, for example scenario or test names, material assertions, rendered workflows, negative paths, and residual limitations, without turning locators into fixed test counts or universal heavyweight coverage.

After ordinary implementation and validation for qualifying work, perform a distinct internal adversarial acceptance sweep before the candidate handoff. Challenge missing data-model representation, incomplete user-action paths, lossy or contradictory transitions, cancellation, early finish, ordinary finish, correction, reload, and final-history behavior, stale summaries or denormalized fields, cross-layer disagreement among persistence, UI, History, coaching context, or API output, happy-path-only claims, missing negative or stale-input paths, requirements without falsifying proof, and evidence language broader than the scenarios executed. Trace representative paths from user action through callable or input validation, transaction, persisted result, reload or derived view, History or coaching context, and correction or closure where relevant. Correct deficiencies within the same valid task, branch, Draft PR, and launch authorization unless a genuine owner-governed question or hard stop is reached.

## Local browser validation

- Normally use the production-isolated local browser foundation when work changes, diagnoses, or accepts authenticated or Firebase-integrated application flows; rendered frontend behavior; mobile or desktop navigation; workout execution or lifecycle UI; PWA or browser-runtime behavior; a defect observable only in the running application; or acceptance criteria about what a user sees, does, or experiences. Operate and directly inspect the rendered application rather than infer browser acceptance from source, configuration, compilation, or the existence of Playwright files.
- Browser validation is ordinarily unnecessary for documentation-only work, catalog-data-only changes, repository administration without application-behavior impact, or isolated backend, validator, or utility changes fully and appropriately tested below the browser layer. Codex remains responsible for proportionate test selection; do not require an expensive browser run when it adds no meaningful evidence.
- An ordinary relevant change normally requires at least one clean complete browser run after the final correction. Require two complete runs from reset when changing or accepting the browser/emulator capability, deterministic fixtures or reset behavior, or production-isolation safeguards; when specifically evaluating repeatability or flakiness; or when the first run gives reason to doubt determinism. Rerun after correcting a browser-discovered defect or an unstable or incomplete result.
- Use Node 22 for acceptance-grade browser or emulator testing when Functions behavior, runtime parity, local safeguards or initialization, or the acceptance claim depends on Node 22 Functions behavior. A disclosed Node 20 fallback is limited to frontend-only browser validation with no Functions behavior change, successful Functions-emulator initialization and complete workflow, passing relevant tests/builds, a passing clean pull-request workflow under Node 22, and a completion claim explicitly limited by the mismatch. Never hide a runtime mismatch or treat Node 20 as generally equivalent.
- A failed production-isolation guard or uncertainty about routing, credentials, required emulators, or unexpected network traffic is a hard stop. Resolve it locally or report a blocker; never redirect to production or staging, remove an emulator, replace the dedicated demo project, supply a cloud credential, weaken a guard, use genuine identity or browser state, or bypass browser network monitoring.
- Documented ignored local-testing artifacts may be generated, but dependency trees, host-local browser binaries, reports, screenshots, traces, videos, emulator/debug logs, and disposable emulator state must remain ignored and uncommitted unless a separately approved redacted artifact belongs in a durable milestone record. Treat browser artifacts as potentially session-like material.
- [Local Firebase and browser testing](docs/app/current/LOCAL_BROWSER_TESTING.md) is the sole detailed authority for commands, ports, fixtures, safeguards, evidence, teardown, and troubleshooting. Do not duplicate those mechanics in higher-level governance.

## Launch, autonomy, and escalation

- Select the launch path after proportionate read-only repository inspection. **Small and clear** work may proceed without waiting only when it is non-patch work and no production release or delegated merge or deployment authority is implicated; Codex first briefly states its understanding, work plan, and verification. Every patch presents outcome understanding, patch classification, work plan, and verification and waits for the canonical patch launch in [owner workflow](docs/OWNER_WORKFLOW.md). A substantial but clear enhancement or milestone presents one combined understanding-and-plan review and waits for its canonical implementation launch. A separate Project Understanding Gate is required only when the desired outcome, scope, acceptance boundary, or another owner-governed matter is materially unsettled; read-only investigation requires no artificial implementation gate.
- Launch classification controls whether Codex waits before implementation and is distinct from work classification, except that every patch requires owner launch approval regardless of size or deployment need.
- A patch whose approved plan includes production release uses the same canonical patch launch as its single launch approval; do not require an ordinary enhancement-or-milestone launch first or add an intervening merge, deployment, or independent-review gate.
- After launch approval—or a valid small-and-clear determination—Codex proceeds autonomously through implementation, validation, debugging, technical-plan revision, required documentation, final-diff inspection, commit, and confirmed draft-PR publication. Interrupt only for a genuine owner-governed decision, separately controlled authority, or actual external blocker; ordinary engineering discoveries, failed checks, and technical-plan revisions do not require owner direction.
- Do not invent additional mandatory authorization phrases. Merge, deployment, production, live-data, destructive, and security-sensitive actions remain separately controlled.

Qualifying substantial work is handed off as an **implementation candidate**. Before independent review passes on the exact published pull-request head, do not claim that the implementation is accepted, conclusively discrepancy-free, or ready for merge authorization. Pre-release review corrections remain in the same valid task, branch, and Draft PR without repeated launch approval. After exact-head independent acceptance, the state is **implementation accepted for first live release**; this is neither project completion nor production acceptance.

## Codex execution environment and durable checkpoints

Codex Desktop in the existing local Strength AI project is the ordinary environment for repository-writing work, debugging, emulator or Playwright validation, repeated test-fix cycles, and work whose value depends on durable publication. Codex Cloud is limited to read-only repository investigations, independent clean-environment verification, and parallel disposable analysis where no publication is required.

For repository-writing work, keep the task branch durable and publish a draft pull request before the longest or riskiest validation phase when the task structure reasonably permits. Early publication is a resilience checkpoint, not evidence that validation, review, or acceptance is complete.

Use the installed GitHub integration for authenticated repository and pull-request operations it supports. Do not instruct the product owner to create another GitHub credential merely because a local GitHub tool is unavailable.

Cloud Shell is reserved for exceptional IAM, secret, billing, architecture, or emergency operations and is not the routine repository operating path.

## Reference-Input Integrity — conditional addendum

When an approved task names a temporary private reference branch for non-image inputs:

- verify the pinned reference head, exact named paths, file identities, authority relationship, and disposition of every input before use, plus the manifest when the package includes one;
- create the implementation branch directly from the verified implementation baseline, never from the reference branch or its commits;
- retrieve reference-only material without merging, rebasing, cherry-picking, or otherwise importing the reference ancestry;
- treat each input according to the classification stated in the authoritative prompt or manifest: reference only, migration or decision source, or intended durable repository artifact;
- never copy a migration or decision source wholesale unless the approved outcome separately requires that exact durable artifact; and
- before publication, report the implementation merge base, prove that reference-input commits are absent from implementation ancestry, verify that unintended `task-inputs/` paths are absent from the diff, and record the final disposition of every input.

Do not delete a reference branch unless the product owner separately authorizes that cleanup.

## Task continuity, publication, and governing-document checks

- Keep one task branch and one draft pull request for each substantial unmerged workstream. Perform implementation, debugging, plan revision, validation, and review correction there while that workstream retains the required baseline and capabilities. During an active production-iteration window, the same Codex task may manage sequential bounded corrective workstreams, but each corrective pull request uses a new dedicated branch after the prior pull request is merged.
- After a merge changes the repository baseline, the current Codex task may continue bounded corrective work only when it can fetch and independently verify the latest GitHub `main`, prove that no dirty, unpublished, stale-branch, or unrelated state will enter the correction, safely establish the clean local baseline required by the repository identity gate, and create the corrective branch directly from that exact verified `main`. Do not continue repository work on the merged or stale branch. Require a fresh task only when the existing task cannot safely re-establish that baseline, when a new product outcome begins, or when formal post-acceptance closeout begins. For bounded corrective work that remains inside the same active outcome and window, [owner workflow](docs/OWNER_WORKFLOW.md) carries the authorization through either the continued-task or fresh-task route without renewed owner approval; reverify the authorization, allowlist, expiry, expected current `main`, and all technical prerequisites before acting. If an execution environment requires trusted direct-owner provenance for consequential operations, transmit that unchanged standing authorization in the fresh task as governed there; this is not a renewed decision, expanded authority, or per-operation approval gate.
- Before publication or PR update, verify required-base ancestry, the exact changed-file list and diff scope, absence of already-merged or unrelated work, and proportional validation.
- Distinguish task-local identity from published GitHub identity. Report a branch, commit, push, or pull request as published only after GitHub confirms it; include the confirmed PR number and URL, published head, and base branch. The published pull request is authoritative for its actual diff, metadata, checks, reviews, threads, draft state, and mergeability.
- Every Codex-managed merge must be a squash merge through a GitHub path that enforces the exact, immediately reverified pull-request head SHA. Immediately before merging, retrieve authoritative GitHub state; verify the authorized pull request, base, head SHA, checks, reviews, unresolved threads, mergeability, and diff scope; and supply that same head SHA to the merge operation's expected-head guard. If the head changes, the guard is unavailable, or any required state is uncertain, do not merge; refresh the evidence and revalidate instead. Afterward, confirm GitHub's reported squash commit, merged head, base, and resulting `main`. This execution safeguard does not grant merge authority.
- Validate every newly introduced external link, especially links to GitHub Actions runs, pull requests, Issues, releases, deployment evidence, and external specifications.
- For governing-document changes, map every material source requirement to one final authoritative destination or record why it was not adopted. Then sweep the affected hierarchy for contradiction, avoidable duplication, misplaced authority, broken or stale cross-references, terminology/status inconsistency, and missing supersession.
- Include source-to-destination coverage and the results of that governance sweep in the completion report. Evidence-chronology and final-head-recording rules are governed by [docs/history/README.md](docs/history/README.md).
- Workflow-improvement records under `docs/history/workflow-improvements/` are non-controlling process-analysis history. Do not read them for ordinary implementation, testing, deployment, or closeout tasks unless the task explicitly concerns workflow improvement, material recurrence, or governance promotion.

## Codex-to-ChatGPT handoff

GitHub remains authoritative for code, repository documentation, milestone records, backlog/current state, and durable technical truth. When ChatGPT Library is available, Codex should save its final handoff report and any non-repository evidence package there at task closeout and report the exact Library filenames. Suitable material includes external read-only assessments, redacted browser or configuration test evidence, and temporary review packages that do not belong in the repository. Do not duplicate authoritative GitHub documents in Library.

If Library is unavailable, produce downloadable local output files and state that limitation. Package multiple files in one ZIP by default; also ZIP a single file when that materially improves downloading by bypassing document preview. Use clean, stable filenames without copy-number suffixes where practical. Never include secrets, tokens, credentials, cookies, MFA codes, recovery material, or unredacted sensitive authentication evidence in Library or ZIP handoffs.

## Work classification and proportional closeout

Classify each meaningful task before implementation. Recommend reclassification if the scope grows materially, but the product owner approves the change.

Work classification describes significance and closeout requirements; it does not determine the launch path.

### Patch

A bounded correction that restores intended behavior without establishing a new feature or major release boundary. A patch may still be substantial for launch, risk, or validation.

Closeout normally includes focused validation, relevant documentation review, changelog review, follow-up capture, and deployment disposition. A patch does not require a milestone folder by default.

### Feature or enhancement

A meaningful change within one or more subsystems that does not establish a major release boundary.

Closeout normally includes a full documentation-impact review, current-project-state and changelog review, Issue and backlog disposition, acceptance evidence where useful, and a milestone record only when release, audit, or migration value justifies one.

### Milestone

A major body of work that establishes a durable baseline, release, migration, architecture, locked baseline, or governance boundary.

Closeout normally includes the complete Definition of Done; milestone `CLOSEOUT.md`, `ACCEPTANCE_EVIDENCE.md`, and `ARTIFACT_MANIFEST.md`; exact SHA and pull request; deployment status; current-state and changelog updates; supersession review; Issue and backlog reconciliation; repository-structure review; and a tag or release where appropriate.

## Definition of Done and documentation impact

Every implementation, documentation, catalog, GPT, security, deployment, or repository-governance task requires a proportional closeout review. Assess and report:

- implementation or documentation changes made;
- automated tests, validation, and manual checks performed;
- whether [README.md](README.md) requires an update;
- whether [docs/START_HERE.md](docs/START_HERE.md) or [docs/CURRENT_PROJECT_STATE.md](docs/CURRENT_PROJECT_STATE.md) requires an update;
- whether relevant files under [docs/app/current/](docs/app/current/), [docs/catalog/current/](docs/catalog/current/), or [docs/gpt/current/](docs/gpt/current/) require updates;
- whether [CHANGELOG.md](CHANGELOG.md) or [docs/BACKLOG.md](docs/BACKLOG.md) requires an update;
- whether milestone, acceptance-evidence, artifact-manifest, or [supersession](docs/archive/SUPERSESSION_REGISTER.md) records require updates;
- whether repository structure or documentation organization is affected;
- deployment disposition; and
- unresolved discrepancies or follow-up work.

For each item, make the required update within scope or state clearly that no update is required and why.

## Bugs, Issues, and future work

Classify every newly discovered bug, defect, enhancement, cleanup item, deferred decision, architecture concern, documentation gap, security concern, or future-work item as one of:

1. resolved in scope;
2. proposed GitHub Issue;
3. backlog context;
4. accepted limitation; or
5. not actionable.

No follow-up item may remain only in a Codex task conversation or pull-request comment. GitHub Issues are the durable actionable work list; [docs/BACKLOG.md](docs/BACKLOG.md) holds enduring product or architecture context.

Unless explicitly authorized, do not create GitHub Issues automatically. Provide a proposed Issue register for product-owner approval instead. Each proposal should include title; type and suggested labels; practical description; evidence or reproduction steps; expected outcome; impact and urgency; dependencies or blockers; relevant files, documents, commits, pull requests, or milestones; and whether it is ready for Codex or still needs a product decision. Avoid duplicates and speculative work.

Do not silently expand scope to resolve newly discovered work unless safety or correctness requires it and the product owner approves the change.

## Routine maintenance and structural change

Perform routine documentation maintenance within approved scope when implementation changes make current documentation inaccurate. Routine maintenance includes updating affected current specs and subsystem documents, [CHANGELOG.md](CHANGELOG.md), [docs/CURRENT_PROJECT_STATE.md](docs/CURRENT_PROJECT_STATE.md) after material state changes, milestone evidence, supersession references, and approved backlog changes.

Do not independently make a substantial repository or documentation reorganization. Explicit product-owner approval is required for adding or removing a top-level subsystem, changing the documentation-authority model, moving major document families, splitting or combining major folders, changing naming or versioning conventions, retiring an authoritative document family, or changing milestone or archive architecture. Propose the structural change, explain the problem, identify migration and link impacts, and wait for approval.

## Final report requirements

The final report must include:

- task classification;
- files changed;
- tests and checks run;
- documentation updated;
- documentation considered but not updated, with reasons;
- changelog and current-state disposition;
- backlog disposition;
- proposed or created GitHub Issues;
- milestone and supersession disposition;
- repository-structure impact;
- deployment status;
- unresolved discrepancies; and
- confirmation of whether production state changed.

A task is complete only when approved scope is done and discovered follow-up work is resolved, documented, or proposed for durable tracking.

## Completion states

1. **Implementation candidate:** validated work, required documentation, and a confirmed Draft PR are ready for independent acceptance review. For qualifying substantial work, this is the strongest pre-review claim.
2. **Implementation accepted for first live release:** independent review has accepted the exact published candidate head. This permits the Project to present the first merge/deployment decision for an enhancement or milestone; it does not prove merge, deployment, live acceptance, or completion.
3. **Repository accepted:** required corrections are complete and the applicable pull request has explicit approval and is merged. Merge alone does not prove deployment or production state.
4. **Live result candidate:** when production iteration is required, the authorized iteration is complete to Codex's best judgment, the cumulative deployed repository state and evidence are identified, deployment or rollback and marked-test cleanup are verified as applicable, and the result is ready for cumulative independent review and owner inspection.
5. **Operationally closed:** for production-requiring work, the owner has inspected the live application and explicitly accepted completion, and required deployment, cumulative review, production evidence, cleanup, and durable follow-up are reconciled. Operational closure for that work never precedes live inspection and explicit acceptance.

For work requiring no deployment or live-app inspection, implementation acceptance and operational closeout may occur together after the owner explicitly accepts the result.

## Production deployment automation

Production authority exists only when expressly granted for the exact bounded outcome. Without the applicable active authorization, never use a class-based live iteration to merge, dispatch a production workflow, inspect an authenticated live application, create or delete production test records, redeploy, or roll back. The canonical class-based sequences, allowed actions, allowlist, expiry, correction loop, cumulative review, and hard stops are governed by [owner workflow](docs/OWNER_WORKFLOW.md); do not duplicate or weaken them here.

Do not infer authority or capability from task class, mergeability, an open environment, tool availability, or a prior deployment. Verify every required technical prerequisite and external result. Production workflows remain `workflow_dispatch`-only, current-main-SHA guarded, WIF-authenticated, action-SHA pinned, boundary-specific, auditable, and free of permanent Google credentials. See [deployment security](docs/app/current/DEPLOYMENT_SECURITY.md).

## Implementation, deployment, and final closeout timing

Implementation pull requests must include the specifications, security guidance, operating instructions, and other documentation needed for accurate review. When production deployment is required but has not occurred, changelog and milestone language must match the established state: `implementation candidate; deployment pending` before exact-head independent acceptance, or `implementation accepted for first live release; deployment pending` afterward. Do not use completion language for a candidate awaiting review or live acceptance.

For production-requiring work, formal closeout begins only after the cumulative exact deployed repository state and evidence receive one final independent review, the owner inspects the live application, and the owner explicitly accepts the project as complete. Before that point, implementation hygiene and evidence preparation may proceed, but final milestone acceptance records, Issue closure, release or tag creation, final backlog reconciliation, supersession, and operational-closeout declarations remain pending. Final production-state claims, operational acceptance evidence, deployment artifacts, and milestone completion normally belong in a fresh post-acceptance documentation task and pull request rooted in then-current verified `main`. Deployment failures may be preserved chronologically, but provisional evidence must not be presented as final closeout.

The applicable patch launch or first-live-release authorization may combine bounded merge and deployment authority; absent that express class-based grant, they remain separate owner-controlled actions. For production-requiring work, final owner acceptance and formal closeout are later lifecycle boundaries. A documentation-only post-acceptance closeout pull request does not require production deployment or inspection of an unchanged live application.
