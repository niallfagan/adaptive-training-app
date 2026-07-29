# Owner workflow

**Status: Current — Normative**

## Roles and approvals

The product owner owns product outcome, priorities, scope, acceptance, consequential tradeoffs, merge authority, and deployment authority—not routine architecture, implementation sequencing, debugging, file selection, or test selection.

The **ChatGPT Project** helps define and protect the product outcome, preserves continuity, advises the owner on consequential decisions, coaches Codex’s reasoning, and independently reviews completed work. It does not ordinarily act as repository engineer, technical planner, engineering manager, or micromanager.

**Codex** is the repository-informed engineering agent. Within the approved outcome, it owns investigation, technical planning and architecture, implementation, validation, debugging, necessary documentation, proportional closeout, and confirmed draft-PR delivery. It does not make product-scope decisions, merge, deploy, or change live data without the applicable owner authority.

**Strength AI GPT** is the private workout-coaching and approved-Action layer. It is not a repository engineering agent or project-governance authority. Locked Strength AI GPT behavior is a product constraint Codex preserves, not an instruction for Codex to behave as the coaching GPT. Avoid an unqualified “GPT” when the actor could be ambiguous.

Codex Desktop in `local-adaptive-training-app` is the ordinary Strength AI execution environment, especially for repository-writing work, debugging, emulator or Playwright validation, repeated test-fix cycles, and work that depends on a durable branch or pull request. The owner may assume that default unless the ChatGPT Project explicitly states an exception.

Codex Cloud is limited to read-only repository investigations, independent clean-environment verification, and parallel disposable analysis where no publication is required. When one of those exceptions applies, the owner-facing handoff must state **USE CODEX CLOUD FOR THIS TASK** and briefly explain why. Environment selection follows durability, iteration, and validation needs rather than apparent task size.

Use the installed GitHub integration for authenticated repository and pull-request operations it supports. If a local GitHub tool is unavailable, Codex uses the available connector or reports the exact capability limitation rather than asking the owner to create another credential. Cloud Shell remains available only for exceptional IAM, secret, billing, architecture, or emergency operations.

Instructions for the product owner must be plain, safe, concise, and copy-paste ready. Separate review from execution, group safe commands, identify the expected result, and stop before deployments, destructive operations, secret changes, or material scope changes unless the product owner explicitly authorizes them. Merge and deployment are separate approved actions.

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

Every external handoff identifies:

- **Actor:** ChatGPT Project, Codex, or product owner;
- **Action:** the exact operation;
- **Authority:** what is authorized and what remains separately controlled;
- **Target:** repository, pull request, Issue, workflow, branch, and SHA as applicable; and
- **Evidence:** what must be returned or independently verified.

Every repository-writing Codex launch identifies the exact repository, verified starting branch or SHA, whether the task is fresh or continuing, the dedicated task-branch expectation, and whether the pull request must be draft or ready for review. Every owner-facing Codex handoff states the starting branch and any manual action the owner must take. Omit the ordinary Desktop project from the owner-facing handoff; name an environment only when it is an exception.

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
- **Owner production acceptance** requires separate authorization and uses the owner-only Test Workout Loader and cleanup UI. A normal Strength AI GPT or submitted workout payload must not include or infer `isTestWorkout`; only the trusted loader assigns strict boolean `true`. A marked production test workout may remain across a bounded set of closely related acceptance iterations when reuse avoids unnecessary setup, but the owner must delete it through the strict-marker cleanup path when that cycle ends and before production acceptance or task closeout is declared complete. Cleanup eligibility is based only on strict `isTestWorkout === true`, never name, source, status, or date heuristics.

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
| Small and clear | Outcome is unambiguous, effects are bounded and reversible, an existing pattern and objective verification exist, and no protected boundary is affected. | Briefly state understanding, work plan, and verification, then proceed without waiting. |
| Substantial but clear | Outcome and owner-governed boundaries are clear, but the work needs a fuller repository-informed plan or carries material technical breadth or risk. | Present outcome understanding and engineering work plan together; wait for one launch approval. |
| Materially uncertain outcome | Desired outcome, scope, acceptance boundary, or another owner-governed consequence remains unsettled. | Stop at a separate Project Understanding Gate before definitive engineering planning. |
| Read-only investigation | The requested work is investigation only. | Investigate and report without inventing an implementation gate. |

Small-and-clear is a launch decision, not a patch/feature/milestone classification. A one-line security or schema change can be substantial; a mechanical wording correction across several files can be small and clear.

Use only these canonical authorizations when their stated condition applies:

- **“Outcome approved. Proceed with repository investigation and prepare your engineering work plan. Do not begin implementation yet.”** authorizes investigation and planning after a Project Understanding Gate, not implementation.
- **“Launch approved. Proceed to completion.”** authorizes implementation, testing, debugging, technical-plan revision, required documentation, final-diff review, and confirmed draft-PR publication.
- **“If your repository inspection confirms that this qualifies as small, clear work, briefly state your understanding, work plan, and verification, then proceed to completion without waiting. If it does not qualify, present the combined understanding and work plan and wait for launch approval.”** supplies the conditional small-and-clear path.
- **“Decision: [state decision]. Resume autonomous execution to completion under the approved outcome.”** resumes after a genuine owner-governed decision.
- **“Continue in the same task and branch. Correct the identified deficiencies and return only when the result is complete and validated. Do not repeat the launch review.”** authorizes review corrections.

After launch approval or a valid small-and-clear classification, Codex works autonomously. Ordinary technical discoveries, failed checks, bugs, dependent changes, and plan revisions are Codex’s responsibility. Interrupt only for a genuine owner-governed decision, separately controlled authority, or actual external blocker; identify the decision, options, consequences, and recommendation without asking the owner to engineer the solution. Do not invent additional mandatory canonical phrases: merge, deployment, production, live-data, destructive, and security-sensitive actions remain separately controlled.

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

Use one Codex task, one task branch, and one draft pull request for one substantial unmerged workstream. Keep implementation, debugging, plan revisions, validation, and review corrections together while that task retains the required baseline and capabilities.

After a merge changes the repository baseline, any new repository-writing lifecycle phase—especially post-deployment documentation closeout—must begin in a fresh Codex task from the latest verified `main`. The launch handoff must name the repository, verified `main` SHA, fresh-task requirement, dedicated branch expectation, and required pull-request draft state.

## Documentation and operational closeout timing

Keep three states distinct. **Implementation complete and ready for review** means validated work, required documentation, and a confirmed draft pull request. **Repository accepted** means required corrections are complete and the pull request has explicit approval and is merged; merge alone does not prove deployment or production state. **Operationally closed** means any required deployment was separately authorized and proportionally verified, with production evidence and durable follow-up reconciled. Repository acceptance and operational closure may coincide only when deployment is not required.

Implementation pull requests update the specifications, security guidance, operating instructions, and other documents required to review the implementation accurately. If deployment remains necessary, the changelog and milestone record must say `implementation complete; deployment pending` or use equally explicit wording.

After the implementation is merged, deployment is separately approved, and production is verified, final production-state claims, operational acceptance evidence, artifact manifests, and milestone closeout are completed in a separate documentation task and pull request. Failed attempts may remain as chronological evidence, but provisional evidence is not final closeout evidence.

Merge approval, deployment approval, and final closeout are separate steps. A documentation-only post-deployment closeout pull request does not itself require deployment.

## Standard closeout and lifecycle flow

1. Codex completes the approved work, proportional validation, documentation-impact review, and follow-up classification.
2. Codex verifies its required-base ancestry, intended changed-file scope, and validation, then publishes a confirmed draft pull request.
3. When access is available, the ChatGPT Project independently inspects the actual published pull request: repository, base, published head, ancestry, changed files, diff scope, title/body, draft state, checks, reviews, unresolved threads, mergeability, acceptance evidence, and newly introduced external links.
4. Review deficiencies are corrected in the same task, branch, and pull request while that task remains valid.
5. Once the published result is accepted, the product owner separately authorizes the exact merge action. Merge authority is not implied by launch approval.
6. Verify the merge and new `main` SHA, reconcile the implementation Issue as appropriate, and immediately determine deployment disposition.
7. If no deployment is required and no durable closeout remains, repository acceptance and operational closure may coincide.
8. If deployment is required, preserve an explicit pending status. The manual handoff must identify the owner as actor, exact workflow, branch, expected current-`main` SHA, approved deployment boundary, excluded boundaries, and the run or other evidence to return.
9. The product owner deliberately dispatches only the separately authorized workflow. ChatGPT Project or Codex must not claim dispatch or success without confirmation.
10. Verify the completed run, deployed SHA, approved boundary, failures or skipped boundaries, and relevant deployment evidence.
11. Obtain proportional product-owner production acceptance; deployment success alone is not product acceptance.
12. If production-state or milestone records remain, launch a fresh documentation-only closeout task from the latest verified `main`.
13. Independently review and, after separate approval, merge the closeout pull request.
14. Reconcile Issues, backlog, follow-up, supersession, and final handoff, then declare the project operationally closed.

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
- Is deployment required and separately authorized?
- Is the repository still organized clearly?
- Is the pull request safe to merge?

## Routine deployment after one-time setup

Review and merge a pull request first. Deployment is a separate approval: open Actions, select the focused production workflow (or the controlled full release), choose `main`, paste the exact current full main SHA, and deliberately run it. Review the job summary and deployment-record artifact. Do not use Cloud Shell for routine releases and never add a Google key or `FIREBASE_TOKEN`.
