# Owner workflow

**Status: Current — Normative**

## Roles and approvals

The product owner owns product outcome, priorities, scope, acceptance, consequential tradeoffs, merge authority, and deployment authority—not routine architecture, implementation sequencing, debugging, file selection, or test selection.

The **ChatGPT Project** helps define and protect the product outcome, preserves continuity, advises the owner on consequential decisions, coaches Codex’s reasoning, and independently reviews completed work. It does not ordinarily act as repository engineer, technical planner, engineering manager, or micromanager.

**Codex** is the repository-informed engineering agent. Within the approved outcome, it owns investigation, technical planning and architecture, implementation, validation, debugging, necessary documentation, proportional closeout, and confirmed draft-PR delivery. It does not make product-scope decisions, merge, deploy, or change live data without the applicable owner authority.

**Strength AI GPT** is the private workout-coaching and approved-Action layer. It is not a repository engineering agent or project-governance authority. Locked Strength AI GPT behavior is a product constraint Codex preserves, not an instruction for Codex to behave as the coaching GPT. Avoid an unqualified “GPT” when the actor could be ambiguous.

Codex Desktop in `local-adaptive-training-app` is the ordinary Strength AI execution environment, especially for repository-writing work, debugging, emulator or Playwright validation, repeated test-fix cycles, and work that depends on a durable branch or pull request. The owner may assume that default unless the ChatGPT Project explicitly states an exception.

Codex Cloud is limited to read-only repository investigations, independent clean-environment verification, and parallel disposable analysis where no publication is required. When one of those exceptions applies, the owner-facing handoff must state **USE CODEX CLOUD FOR THIS TASK** and briefly explain why. Environment selection follows durability, iteration, and validation needs rather than apparent task size.

Use the installed GitHub integration for authenticated repository and pull-request operations it supports. Local GitHub CLI (`gh`) authentication is optional, not a universal prerequisite: if `gh` is unavailable or unhealthy, Codex uses an approved connector or other existing route that can perform and verify the operation, and reports only the exact capability that remains unavailable. Do not ask the owner to create, repair, or supply another credential merely to satisfy an optional route. Cloud Shell remains available only for exceptional IAM, secret, billing, architecture, or emergency operations.

Instructions for the product owner must be plain, safe, concise, and copy-paste ready. Separate review from execution, group safe commands, identify the expected result, and stop before deployments, destructive operations, secret changes, or material scope changes unless the product owner explicitly authorizes them. Merge and deployment are separately controlled unless the applicable class-based authorization expressly combines them inside a bounded window.

GitHub is authoritative for code, repository documentation, milestone records, backlog and current state, and other durable technical truth. Codex tasks and ChatGPT conversations are working environments, not the permanent task list.

When access is available, the ChatGPT Project independently reviews the actual published pull-request diff, checks, and acceptance evidence against the intended outcome rather than relying solely on Codex’s completion report. Any accepted decision affecting durable product behavior, governance, architecture, or operations must be incorporated into the appropriate authoritative GitHub documentation, Issue, or pull request; it must not remain authoritative only in conversation.

## Capability preflight and actor-explicit handoffs

Early in repository work, determine which available actor and environment can perform and verify each likely external action:

- inspect the private repository and verify the current `main` SHA;
- create, publish, or update a pull request;
- inspect the published diff, metadata, checks, reviews, threads, and mergeability;
- merge a pull request;
- create, edit, or close Issues;
- dispatch a deployment workflow;
- verify a workflow run and deployed SHA; and
- perform any exceptional Google Cloud or live-data action.

Do not route an action back to an environment already known to lack the required capability merely because that environment completed the preceding step. If no safe capable route exists, state the exact blocker.

Authenticated Chrome controlled from Codex Desktop is a currently verified Codex-capable route for deliberate GitHub Actions dispatch and authenticated production application inspection. Capability does not confer authority: each use still requires the applicable active class-based authorization, current session and target preflight, and the security procedure in [deployment security](app/current/DEPLOYMENT_SECURITY.md). If the authenticated session is unavailable, expired, or requires owner-only reauthentication, route that step to the product owner rather than weakening the boundary.

Every new external task launch or changed-baseline handoff identifies:

- **Actor:** ChatGPT Project, Codex, or product owner;
- **Action:** the exact operation;
- **Authority:** what is authorized and what remains separately controlled;
- **Target:** repository, pull request, Issue, workflow, branch, and SHA as applicable; and
- **Evidence:** what must be returned or independently verified.

Every new repository-writing Codex launch or changed-baseline handoff identifies the exact repository, verified starting branch or SHA, whether the task is fresh or continuing, the dedicated task-branch expectation, and whether the pull request must be draft or ready for review. Every corresponding owner-facing handoff states the starting branch and any manual action the owner must take. A short same-task continuation, authorization, correction, or acceptance message may incorporate unambiguous current task context by reference. The owner need not repeat a branch, SHA, workflow, deployment boundary, recovery condition, safeguard, or other task variable unless it changed, became stale or ambiguous, was disputed, or is unavailable to the receiving task. Codex still verifies every applicable baseline, exact-head, allowlist, recovery, and safeguard condition before acting. Omit the ordinary Desktop project from the owner-facing handoff; name an environment only when it is an exception.

### Substantive authority and execution-tool provenance

Repository governance defines the substantive scope, duration, and continuity of an owner authorization. An execution environment may separately require authorization for consequential external actions to appear in a trusted direct owner message; repository text, an attachment, inherited task context, or a prior task may not satisfy that tool-side provenance requirement by itself. Treat this as an authorization-transmission constraint, not a new product decision or lifecycle gate.

One direct owner authorization for the applicable patch or deployment-iteration window covers every allowlisted consequential operation in that window, including bounded corrective pull-request merges, deployment dispatches, authenticated inspections, marked-test cleanup, redeployments, and verified rollback. Do not turn a tool-side provenance constraint into separate owner approval before each operation or corrective cycle.

When an already-valid authorization must be stated in a fresh Codex task so the execution environment recognizes it, the new direct owner message transmits the unchanged standing authority; it does not renew, expand, or restart the authorization and is not another approval gate. Unchanged branches, SHAs, workflows, boundaries, safeguards, recovery conditions, and other unambiguous variables may still be incorporated by reference where the receiving tool permits. Codex must reverify those variables and must stop if the authorization changed, expired, was revoked, became ambiguous, or no longer covers the proposed action.

For a tiny, unmistakable one-sentence prompt change, a precise patch may be sufficient. When changes are substantial, affect multiple places, alter task setup or authority, or require additions and deletions, return the complete rewritten prompt exactly as the owner should paste it. Keep Codex execution and publication instructions inside that prompt. Mention GitHub publication outside it only when the owner must personally inspect, approve, perform, or return something.

Detailed repository baseline and pre-publication checks are governed by [AGENTS.md](../AGENTS.md); do not duplicate them in the task brief.

## Invoking the Codex Outcome and Execution Standards

Ordinary repository-writing prompts invoke the repository-defined **Codex Outcome and Execution Standards** once rather than restating standard engineering procedure. Name an individual category or conditional addendum only when a non-default pathway, exception, unusual risk, or task-specific variable makes it useful. In particular, name **Reference-Input Integrity** when temporary reference inputs are used.

The prompt still provides the complete task-specific handoff:

- the approved outcome, scope, acceptance boundary, and exclusions;
- repository, fresh-or-continuing task state, starting branch, and verified baseline SHA;
- named reference branch, pinned head, input paths, authority hierarchy, classifications, and dispositions when applicable;
- owner overrides, qualifications, unresolved decisions, and deviations from repository defaults;
- requested launch stage and draft-versus-ready pull-request expectation; and
- any task-specific evidence requirement or exception to controlled merge, deployment, production, live-data, destructive-action, or security-sensitive boundaries.

When a named decision source already contains detailed approved requirements, the prompt identifies that source and remains complete in outcome, authority, variables, overrides, boundaries, and evidence without copying the decision source wholesale. Repeat source detail only when needed to resolve ambiguity, conflict, or material safety risk. The named standards do not reduce Codex's ownership of repository investigation, architecture, implementation, debugging, necessary documentation, or proportionate test selection.

## Temporary non-image reference inputs

When a Codex handoff requires a non-image file that is not already present on the implementation baseline, the ChatGPT Project—not the product owner—normally publishes the file to a temporary private GitHub reference branch rooted at verified current `main`. The owner should not ordinarily attach the file to Codex or perform the GitHub publication work.

Publish only the native inputs Codex genuinely needs under `task-inputs/<task-name>/`. Publish text as text and binaries as their original binary objects; do not convert a binary into chunked text merely to fit a text-only publication route. Owner-facing product or UX work may be developed and approved in DOCX, but the ChatGPT Project normally publishes a faithful Markdown decision source for Codex. That Markdown is the functional authority for the implementation task; the working DOCX is not a parallel Codex authority unless the prompt identifies a native-office-document exception because comments, tracked revisions, substantive formatting, embedded objects, or direct office-document editing materially matter. When a runnable UI reference is also supplied, the authority relationship in the UI reference section below still applies.

The Project must:

1. verify the implementation baseline and create a uniquely named temporary reference branch from it;
2. publish only the required native inputs and classify each as **reference only**, **migration or decision source**, or **intended durable repository artifact**;
3. add a manifest only when package complexity makes a technical inventory materially useful—for example, multiple classifications, binary assets, subdirectories, reconstruction instructions, differing dispositions, or integrity requirements not adequately expressed in the prompt;
4. fetch the final files from the pinned published head through the same durable consumer path Codex will use, verify their paths and identities, and open, render, operate, or reconstruct them as applicable;
5. confirm the prompt's branch, head, paths, authority, classifications, and dispositions against that verified package before launch; and
6. instruct Codex to create its implementation branch directly from verified `main`, retrieve the inputs without importing reference ancestry, and prove clean ancestry and final input disposition before acceptance.

Git commit and blob identity are normally sufficient for an ordinary text-native package. Require independent hashes, reconstruction steps, or a manifest only when package complexity makes them materially useful. A manifest may carry a fuller technical inventory, but it is never the sole location of essential task setup or authority.

The reference branch is an immutable input shelf after launch. Do not create its pull request, merge it, rebase onto it, cherry-pick it, or inherit from it. Before acceptance, Codex and the ChatGPT Project verify that reference commits and unintended `task-inputs/` paths are absent from the implementation ancestry, diff, and pull request. The branch may be deleted only after implementation acceptance and merge, or abandonment, through an appropriately authorized route. Images may use the normal image handoff. Never place secrets, credentials, production data, private authentication evidence, or other GitHub-inappropriate material on a reference branch.

## UI reference artifacts

For UI work, the normal reference artifact is a runnable HTML/CSS prototype with any required assets. The approved decision document governs behavior, scope, accessibility, constraints, exceptions, and unresolved boundaries; the runnable prototype governs demonstrated layout, spatial relationships, responsive behavior, and interaction intent; and the Codex brief states the authority hierarchy and implementation boundary.

Screenshots may supplement the prototype or serve as an explicitly justified practical alternative when no usable source prototype exists, the relevant state is not reasonably reproducible in standalone HTML, the reference is small or purely illustrative, or producing a prototype would be disproportionate. When both exist, the runnable source prototype outranks derivative screenshots. Final application screenshots are implementation evidence, not substitutes for the maintained decision document or source prototype.

## Test-data pathways

Keep two pathways strictly separate:

- **Codex implementation testing** uses only repository-approved synthetic emulator fixtures and never production. Detailed fixture identity, marker, reset, reuse, isolation, and teardown rules are in [local Firebase and browser testing](app/current/LOCAL_BROWSER_TESTING.md).
- **Authorized production acceptance** uses the owner-only Test Workout Loader and cleanup UI. Codex may operate that pathway only when an active class-based authorization expressly covers production inspection and marked test records; otherwise the product owner remains the actor. A normal Strength AI GPT or submitted workout payload must not include or infer `isTestWorkout`; only the trusted loader assigns strict boolean `true`. A marked production test workout may remain across one bounded related acceptance cycle when reuse avoids unnecessary setup, but it must be deleted through the strict-marker cleanup path before final owner acceptance or formal closeout. Codex verifies exact cleanup when it is the authorized actor. Cleanup eligibility is based only on strict `isTestWorkout === true`, never name, source, status, or date heuristics. Genuine records must never be altered.

## Browser-validation acceptance

The product owner and ChatGPT Project should normally expect local browser evidence when application work changes, diagnoses, or accepts authenticated or Firebase-integrated flows, rendered behavior, navigation, workout lifecycle UI, PWA/browser-runtime behavior, a running-application defect, or user-experience acceptance criteria. Codex retains responsibility for proportionate test selection; documentation, repository administration, catalog-only work, and isolated lower-layer changes do not require browser testing when rendered or interactive behavior is not part of acceptance. Detailed commands and technical mechanics remain centralized in [local Firebase and browser testing](app/current/LOCAL_BROWSER_TESTING.md).

For an ordinary relevant change, minimum evidence is at least one clean complete run after the final correction. The completion report should confirm that Codex operated the intended rendered workflow, verified the relevant interactions and UI state, directly inspected the resulting screenshot or equivalent rendered evidence, checked navigation or persistence where relevant, monitored console errors, uncaught page errors, failed requests, and non-loopback requests, and observed no unexpected completed non-loopback application traffic. It should also confirm clean teardown, final tracked working-tree scope, and any local runtime mismatch. A build result or the presence of Playwright files is not browser acceptance evidence.

Two complete runs from reset are required when accepting or changing the browser/emulator capability, fixture reset or deterministic seeding, or production-isolation safeguards; specifically evaluating repeatability; investigating intermittent behavior; or responding to a first run that makes determinism doubtful. They are not mandatory for every ordinary UI change. A run must also be repeated after correction of a browser-discovered defect or when the earlier result was unstable or incomplete. Repeatability is based on stable identity, records, rendered content, state transitions, navigation or persistence, failure results, and teardown—not pixel-identical screenshot bytes.

Reviewers should require explicit disclosure when local browser validation did not use the Functions-declared Node 22 runtime and should assess only the limited claim permitted by the technical authority. They should also distinguish a capability smoke test—which may intentionally prove orchestration, isolation, reset, repeatability, and teardown—from an ordinary UI change that normally needs one final clean acceptance run. Local browser acceptance does not prove production behavior, deployment, repository acceptance, or operational closure; those remain separately evidenced and controlled.

Materially relevant pull requests automatically produce a private, three-day GitHub Actions browser-evidence artifact through a positive runtime-path filter; ineligible documentation, administration, catalog-only, or isolated lower-layer changes are not blocked by an absent browser run. Codex reports the exact workflow run, artifact, and tested head after final or review-candidate validation. The product owner is not the routine evidence courier, and this handoff is not a checkpoint during Codex's autonomous local iteration. ChatGPT Project independently retrieves raw evidence only when proportionate to visual significance, risk, ambiguity, or unresolved acceptance doubt. Transient screenshots, reports, traces, video, and logs remain outside repository history, and neither local nor GitHub browser evidence proves deployment or production behavior. Detailed paths, safeguards, contents, retention, and troubleshooting remain in [local Firebase and browser testing](app/current/LOCAL_BROWSER_TESTING.md).

## Proportional launch and autonomous execution

The normal pattern is: understand the outcome and present a work plan → obtain launch approval when required → execute autonomously → return with completion proof.

| Launch path | When it applies | Codex action |
|---|---|---|
| Small and clear | Non-patch work only: the outcome is unambiguous, effects are bounded and reversible, an existing pattern and objective verification exist, no protected boundary is affected, and no production release or delegated merge or deployment authority is implicated. | Briefly state understanding, work plan, and verification, then proceed without waiting. |
| Substantial but clear | Outcome and owner-governed boundaries are clear, but the work needs a fuller repository-informed plan or carries material technical breadth or risk. | Present outcome understanding and engineering work plan together; wait for one launch approval. |
| Materially uncertain outcome | Desired outcome, scope, acceptance boundary, or another owner-governed consequence remains unsettled. | Stop at a separate Project Understanding Gate before definitive engineering planning. |
| Read-only investigation | The requested work is investigation only. | Investigate and report without inventing an implementation gate. |

Small-and-clear is available only to qualifying non-patch work. Every patch presents its outcome understanding, patch classification, work plan, and verification and waits for owner launch approval, even when it is mechanically small or needs no deployment. A one-line security or schema change can also be substantial.

Use these general authorizations when their stated condition applies. The canonical patch, enhancement-or-milestone implementation, and first-live-release authorizations are defined in the class-based sequence below:

- **“Outcome approved. Proceed with repository investigation and prepare your engineering work plan. Do not begin implementation yet.”** authorizes investigation and planning after a Project Understanding Gate, not implementation.
- **“If your repository inspection confirms that this qualifies as small, clear non-patch work with no production release or delegated merge or deployment authority implicated, briefly state your understanding, work plan, and verification, then proceed to completion without waiting. If it does not qualify, present the applicable combined understanding and work plan and wait for launch approval.”** supplies the conditional small-and-clear path.
- **“Decision: [state decision]. Resume autonomous execution to completion under the approved outcome.”** resumes after a genuine owner-governed decision.
- **“Continue in the same task and branch. Correct the identified deficiencies and return only when the result is complete and validated. Do not repeat the launch review.”** authorizes review corrections.

After launch approval or a valid small-and-clear classification, Codex works autonomously. Ordinary technical discoveries, failed checks, bugs, dependent changes, and plan revisions are Codex’s responsibility. Interrupt only for a genuine owner-governed decision, separately controlled authority, or actual external blocker; identify the decision, options, consequences, and recommendation without asking the owner to engineer the solution. Do not invent additional mandatory canonical phrases: merge, deployment, production, live-data, destructive, and security-sensitive actions remain separately controlled.

The ChatGPT Project may clarify or challenge an owner instruction, but it must not silently narrow, defer, or replace expressly granted authority unless a governing hard stop requires it. When the owner directs Codex to verify a proposition, record the decision, and proceed either way, that verification is nonblocking: Codex continues through all expressly authorized downstream actions unless the finding creates a hard stop or a materially broader discrepancy.

## Class-based launch and production authority

The proportional launch model remains one gate. While the product owner remains the sole application user, the project intentionally accepts bounded, reversible production instability when it reduces routine owner involvement and accelerates learning; it does not accept uncontrolled consequences, data loss, weakened security, altered genuine records, uncertain recovery, or unbounded scope. Production authority is never inferred from launch classification, work classification, tool availability, mergeability, or an open production environment; it exists only through the applicable express authorization below. An authorization can activate only capabilities that are currently verified. When dispatch, merge, production-browser, permission, cleanup, rollback, or verification prerequisites are absent or uncertain, record the activation gap and stop rather than treating the approved operating model as implemented capability.

### Patch

Every patch presents its outcome understanding, patch classification, work plan, and verification and waits for:

> **Patch launch approved. Proceed through live verification and return when you believe the cumulative live result is ready for final independent review and my acceptance.**

The approved outcome and presented plan determine whether a patch is non-live or includes bounded production release and live-app inspection. When those live actions are expressly in scope, that one approval may authorize Codex to implement and validate the bounded patch; publish and merge validated corrective pull requests through the approved GitHub path; dispatch the exact allowlisted current-main-SHA-guarded workflow; verify its run, deployed SHA, and Firebase boundary; inspect the authenticated live application through an approved Codex Desktop browser path; create and exactly delete clearly marked test records through approved application pathways when necessary; correct bounded defects; redeploy; and perform and verify rollback to the intended last-known-good state. It creates no intervening independent-review, merge, deployment, or routine correction gate. Codex returns only with a cumulative live result candidate or a hard stop. For a non-live patch, only the implementation, validation, documentation, and publication actions in the approved plan are active unless the owner separately grants another controlled authority.

### Enhancement or milestone

An enhancement or milestone presents its outcome understanding, classification, work plan, and verification and waits for:

> **Launch approved. Proceed through implementation review. Do not merge or deploy.**

That approval authorizes implementation, validation, debugging, technical-plan revision, required documentation, final-diff review, and publication of an implementation candidate. It does not authorize merge or production deployment. The ChatGPT Project first independently reviews the exact published candidate head. If accepted, the state is **implementation accepted for first live release**, and the owner may authorize:

> **I approve the accepted candidate’s first live release. Launch deployment.**

This short command automatically opens the deployment-iteration window already established by the task. When the accepted candidate, exact head, approved outcome, allowlisted workflows and Firebase boundaries, expected current `main`, browser and marked-test pathways, rollback path, scope, and expiry are unambiguous in the same task, the command incorporates them by reference; the owner need not restate them. Codex remains responsible for immediate exact-head and stale-state verification and for enforcing every applicable safeguard.

The command authorizes the complete governed merge-deploy-inspect-diagnose-correct-redeploy loop: exact-head-guarded squash merge of the accepted candidate, allowlisted production deployment, verification of every external result, authenticated live inspection, creation and exact cleanup of clearly marked test records through approved application pathways when needed, bounded corrective pull requests and guarded merges, repeated allowlisted deployment, and verified rollback. Codex continues until the cumulative live result is ready for final independent review and owner live inspection or a governing hard stop occurs. No repeated owner approval or independent review is required before each bounded corrective cycle.

### Window controls and review sequence

The active allowlist consists only of the established outcome, accepted or corrective repository heads, workflow and Firebase boundaries, marked-test pathway, browser-inspection pathway, rollback path, scope, and time limit. Authority expires when the owner accepts completion, revokes it, the approved outcome changes, the stated window expires, or a hard stop occurs. Incorporation by reference never expands that allowlist or weakens exact-head, expected-current-`main`, recovery, security, genuine-record, migration, compatibility, data-loss, IAM, secret, billing, cleanup, deployment-verification, or rollback safeguards.

Within an active window, the current Codex task may continue bounded corrective work after a merge when it can safely fetch and independently verify the latest GitHub `main`, establish a clean baseline with no stale or unrelated task state, and create the corrective branch directly from that exact baseline. If the existing task cannot prove those conditions, use a fresh Codex task for the correction. The active authorization carries through either route without repetition or renewed owner approval while the work remains within the same outcome, allowlist, scope, and unexpired window. The continued or fresh task must reverify the latest `main`, current authorization, expected SHA, technical capabilities, and external state before acting. A changed outcome, expired or revoked window, hard stop, or action outside the allowlist still requires fresh owner authority.

All Codex-managed merges use the exact-head-SHA-guarded squash procedure governed by [AGENTS.md](../AGENTS.md). An active window supplies merge authority only for its allowlisted pull requests; it never relaxes that execution safeguard.

The initial qualifying enhancement or milestone receives independent review of the exact published candidate before first release. A patch has no intervening independent-review gate after patch launch approval. Bounded corrective pull requests inside an open window need no repeated independent review before merge or redeployment. Before final owner acceptance for production-requiring work, the ChatGPT Project independently reviews the cumulative exact deployed repository state and evidence once. Codex then presents a **live result candidate**; the owner inspects the live application and explicitly accepts completion before formal closeout can begin.

The non-live closeout exception below applies when neither deployment nor live-app inspection is required.

### Verification and hard stops

Workflow dispatch is an action, not a verified deployment. After deployment, verify successful workflow completion, the intended SHA at every affected approved boundary, live application load and authentication, proportionate intended behavior, absence of obvious console, network, or backend errors, and exact marked-test disposition. A rollback is complete only after verifying the rollback workflow, last-known-good SHA and boundary, live load and authentication, restoration of critical behavior, and absence of obvious console, network, or backend failure.

Fresh owner approval is required for material product-scope expansion; destructive or difficult-to-reverse migration; alteration of genuine workout history or other genuine records; weakened authentication, authorization, privacy, or security; IAM, credential, secret, billing, service-account, Workload Identity Federation, or comparable cloud-administration change; a workflow or Firebase boundary outside the allowlist; material compatibility or data loss; a locked Strength AI GPT baseline change; destructive external action outside the approved rollback path; or uncertainty preventing reliable deployment, recovery, verification, or exact test-data cleanup.

## ChatGPT Library and downloadable handoffs

When ChatGPT Library capability is available, Codex saves its final handoff report and appropriate non-repository evidence there and reports the exact filenames in the closeout. External read-only assessments, redacted browser or configuration test evidence, and temporary review packages are appropriate when they do not belong in GitHub. Do not create Library copies of authoritative GitHub documents merely for handoff; duplicate authorities become stale.

When Library is unavailable, Codex provides downloadable local output files and states the limitation. Multiple deliverables are packaged in one cleanly named ZIP by default. A single file is also zipped when bypassing document-preview behavior materially improves downloading. Files inside ZIPs use clean, stable names without copy-number suffixes where practical. Library and ZIP handoffs must never contain secrets, tokens, credentials, cookies, MFA codes, recovery material, or unredacted sensitive authentication evidence.

## Work classification and proportional closeout

Classify every meaningful task before implementation as a patch, feature/enhancement, or milestone. This classification describes significance and closeout burden; it does not determine the launch path or let the ChatGPT Project pre-plan Codex’s engineering. Codex may recommend reclassification when repository evidence changes significance; the product owner decides when it changes scope, governance, closeout burden, or release significance.

### Patch

A bounded correction that restores intended behavior without a new feature or major release boundary. It may still require substantial-work launch review and extensive validation. Closeout normally includes focused tests or checks, relevant documentation review, follow-up capture, changelog review, and deployment disposition. A milestone folder is not required by default.

### Feature or enhancement

A meaningful change within one or more subsystems. Closeout normally includes a full documentation-impact review, current-state and changelog review, Issue and backlog disposition, acceptance evidence where useful, and a milestone record only when justified.

### Milestone

A major release, migration, architecture change, locked baseline, or independently significant body of work. Closeout normally includes the full Definition of Done; milestone closeout records; exact SHA and pull request; deployment status; supersession review; Issue and backlog reconciliation; current-state and changelog updates; repository-structure review; and a tag or release where appropriate.

Detailed milestone expectations are in [docs/history/README.md](history/README.md).

## Task and branch continuity

Use one task branch and one draft pull request for each substantial unmerged workstream. Keep implementation, debugging, plan revisions, validation, and review corrections together while that workstream retains the required baseline and capabilities. An active production-iteration window may retain the same Codex task across sequential bounded corrective branches and pull requests when the baseline procedure above succeeds.

A fresh Codex task is required when the existing task cannot safely re-establish the latest verified `main` as a clean corrective baseline, when a new product outcome begins, or when formal post-acceptance closeout begins. When a fresh task is needed only for the baseline of bounded corrective work inside the same active window, the active authorization carries into it without renewed owner approval. A new-outcome or closeout handoff establishes the repository, verified `main` SHA, fresh-task requirement, dedicated branch expectation, and required pull-request draft state. The owner need not restate those variables when the Project or receiving task can establish them from unambiguous current context. A new product outcome follows its applicable launch and authority path; owner acceptance of a cumulative live result follows the automatic closeout path below.

## Documentation and operational closeout timing

Keep five states distinct when the work requires production release or live-app inspection. **Implementation candidate** means validated work, required documentation, and a confirmed Draft PR are ready for independent acceptance review. **Implementation accepted for first live release** means the ChatGPT Project accepted the exact published candidate head; it is not completion or deployment. **Repository accepted** means the applicable pull request has explicit approval and is merged; merge alone does not prove deployment or production state. **Live result candidate** means Codex has identified the cumulative deployed state and believes the authorized live iteration is ready for final review and inspection. **Operationally closed** means final cumulative review, owner live inspection and explicit completion acceptance, verified deployment or rollback, exact marked-test cleanup, and durable follow-up are reconciled. For production-requiring work, operational closure never precedes owner live inspection and explicit acceptance.

For work requiring no deployment or live-app inspection, implementation acceptance and operational closeout may occur together after the owner explicitly accepts the result.

Implementation pull requests update the specifications, security guidance, operating instructions, and other documents required to review the implementation accurately. If deployment remains necessary, the changelog and milestone record must match the established state: `implementation candidate; deployment pending` before exact-head independent acceptance, or `implementation accepted for first live release; deployment pending` afterward. A candidate awaiting review or live acceptance is not complete.

For production-requiring work, after cumulative independent review, the owner may make the lifecycle transition with:

> **I inspected the live app and accept the cumulative result as complete.**

That statement automatically closes the deployment-iteration window, ends production authority, initiates a fresh documentation-only closeout task, and authorizes Codex to complete proportional closeout through validation, exact-head-guarded squash merge, post-merge verification, reconciliation, and operational closure. No separate closeout launch, routine pre-merge independent Project review, or later closeout-merge authorization is required. Codex stops only for a governing hard stop or a materially broader discrepancy that cannot be resolved within documentation-only closeout authority. Final production-state claims, operational acceptance evidence, artifact manifests, and milestone closeout are completed in that fresh task and pull request when durable closeout work remains. Failed attempts may remain as chronological evidence, but provisional evidence is not final closeout evidence. The ChatGPT Project may inspect the completed closeout afterward; a minor factual error may be corrected through a later documentation change.

The applicable patch launch or first-live-release authorization may combine bounded production merge and deployment authority. Outside those grants and the automatic documentation-only closeout grant above, merge and deployment remain separately owner-controlled. For production-requiring work, final owner acceptance and formal closeout are later boundaries. A documentation-only post-acceptance closeout pull request does not itself require deployment or inspection of an unchanged live application.

## Standard closeout and lifecycle flow

1. Codex completes the approved implementation, proportionate validation, documentation-impact review, follow-up classification, and any required internal traceability and adversarial acceptance sweep.
2. Codex verifies required-base ancestry, intended changed-file scope, and validation, then publishes a confirmed Draft PR as an implementation candidate.
3. For a qualifying enhancement or milestone, the ChatGPT Project independently inspects the exact published candidate head, ancestry, diff, checks, reviews, threads, mergeability, evidence, and external links. Review deficiencies are corrected in the same valid task, branch, and Draft PR without another launch gate.
4. When an enhancement or milestone candidate is independently accepted, record **implementation accepted for first live release**. A patch proceeds instead under its approved patch launch without this intervening review.
5. If no deployment or live-app inspection is required, obtain the applicable merge authority, complete proportional repository acceptance, and apply the non-live closeout exception above.
6. If production iteration is required, confirm the applicable patch launch or first-live-release authorization and its exact head, outcome, allowlisted workflow and Firebase boundaries, expected current `main`, browser and test-data pathways, rollback path, and expiry. Verify every technical prerequisite before acting.
7. Within the active window, merge and deploy only as authorized, verify each external result, inspect the live application, use and exactly clean up marked test records only when needed, and correct bounded defects through validated corrective pull requests without repeated routine approval.
8. Stop for any hard-stop condition or material expansion. Otherwise continue until Codex can identify the cumulative exact deployed repository state and evidence as a **live result candidate**.
9. The ChatGPT Project independently reviews that cumulative exact deployed state and evidence once. Correct any bounded deficiency while the window remains open; a hard stop or expanded outcome returns to controlled review and fresh authority.
10. Verify successful deployment or rollback, the exact deployed SHA and approved boundaries, live load and authentication, proportionate behavior, error state, and exact marked-test cleanup.
11. The owner inspects the live application and explicitly accepts the project as complete. Deployment success and independent review alone are not owner acceptance.
12. That acceptance automatically ends production authority and initiates the authorized fresh documentation-only closeout task from latest verified `main`. Codex completes proportional closeout, validates and exact-head-guarded squash-merges the closeout pull request, verifies the merge, reconciles Issues, backlog, supersession, and follow-up, and declares operational closure without another routine launch, pre-merge Project-review return, or merge authorization. The Project may inspect the completed closeout afterward.

Detailed repository execution checks live in [AGENTS.md](../AGENTS.md). Evidence-record standards live in [docs/history/README.md](history/README.md).

## GitHub Issues and the backlog

GitHub Issues are the durable actionable work list for bugs, enhancements, cleanup, documentation, security, catalog, GPT, frontend, backend, operations, and deferred architecture. One approved Issue should normally map to one bounded branch and one draft pull request unless related Issues are intentionally grouped.

By default, Codex produces a proposed Issue register. The product owner decides which entries should become Issues, and Codex creates only those explicitly authorized. Even when creation is authorized, Codex should avoid duplicates, speculative work, and silent scope expansion.

A useful Issue explains:

- the current problem or proposed improvement and why it matters;
- current and desired behavior;
- evidence or reproduction steps;
- scope boundaries and acceptance criteria;
- relevant files and documentation;
- suggested type, labels, and priority;
- dependencies or blockers; and
- whether a product or architecture decision is still required.

The Issue should preserve the durable requirement; exact implementation prompts are usually temporary.

Use [docs/BACKLOG.md](BACKLOG.md) for enduring product or architecture context. Use GitHub Issues for actionable work. When a backlog topic becomes actionable, link or create an approved Issue rather than maintaining two independent descriptions that can drift.

Roadmap, backlog, deferred-work, and historical context do not themselves authorize, prioritize, or become an automatic next implementation task.

## Documentation upkeep

Codex should update documentation whenever approved work makes current documentation inaccurate. Every closeout must explicitly record the disposition of:

- [README.md](../README.md);
- [docs/START_HERE.md](START_HERE.md);
- [docs/CURRENT_PROJECT_STATE.md](CURRENT_PROJECT_STATE.md);
- affected files under [docs/app/current/](app/current/), [docs/catalog/current/](catalog/current/), and [docs/gpt/current/](gpt/current/);
- [CHANGELOG.md](../CHANGELOG.md);
- [docs/BACKLOG.md](BACKLOG.md);
- milestone records in [docs/history/README.md](history/README.md);
- acceptance evidence and artifact manifests; and
- [docs/archive/SUPERSESSION_REGISTER.md](archive/SUPERSESSION_REGISTER.md).

Routine updates within the approved documentation architecture may be made when necessary. A substantial reorganization requires a proposal and explicit product-owner approval. Codex should identify structural friction—such as duplicate authority, stale indexes, excessive folder depth, unclear ownership among app, catalog, and GPT documents, or a new subsystem needing governance—and propose a migration plan instead of reorganizing independently.

## Product-owner closeout questions

At closeout, the product owner should be able to answer:

- Is the work classification still correct?
- Is the approved work complete?
- Were tests and verification sufficient?
- Are current documents accurate?
- Were new bugs and future work durably captured?
- Which proposed Issues should be created, and are any ready for Codex?
- Did the project state materially change?
- Is a milestone record required?
- Is deployment required, and what active class-based or separate authorization covers it?
- Is the repository still organized clearly?
- Is the pull request safe to merge?

## Routine deployment after one-time setup

The operational route remains deliberate `workflow_dispatch`: open Actions, select the focused production workflow (or controlled full release), choose `main`, paste the exact current full main SHA, and run it. Review the job summary and deployment-record artifact. Within an applicable active authorization, Codex may perform this step through the verified authenticated Chrome pathway; otherwise the product owner remains the actor. Follow [deployment security](app/current/DEPLOYMENT_SECURITY.md) and [deployment operations](app/current/DEPLOYMENT_AND_OPERATIONS.md), do not use Cloud Shell for routine releases, and never add a Google key or `FIREBASE_TOKEN`.
