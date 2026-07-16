# Owner workflow

**Status: Current — Reference**

## Roles and approvals

The product owner leads product direction, architecture decisions, implementation scope, prioritization, acceptance, merge approval, and deployment approval. Codex implements approved work, validates it, performs proportional closeout, and identifies documentation, Issue-tracking, repository-governance, and deployment consequences. Architecture and review happen in ChatGPT project chats; implementation happens in Codex.

Routine Codex repository work uses the installed GitHub-connected cloud/API integration. It does not require a local repository checkout, local Git, GitHub CLI, `gh` authentication, or Cloud Shell. If that integration is unavailable, Codex reports the connector limitation instead of instructing the product owner to create another GitHub credential. Local tooling may still be used when the product owner explicitly chooses a local-development task. Cloud Shell remains available only for exceptional IAM, secret, billing, architecture, or emergency operations.

Instructions for the product owner must be plain, safe, concise, and copy-paste ready. Separate review from execution, group safe commands, identify the expected result, and stop before deployments, destructive operations, secret changes, or material scope changes unless the product owner explicitly authorizes them. Merge and deployment are separate approved actions.

GitHub is authoritative for code, repository documentation, milestone records, backlog and current state, and other durable technical truth. Codex tasks and ChatGPT conversations are working environments, not the permanent task list.

## ChatGPT Library and downloadable handoffs

When ChatGPT Library capability is available, Codex saves its final handoff report and appropriate non-repository evidence there and reports the exact filenames in the closeout. External read-only assessments, redacted browser or configuration test evidence, and temporary review packages are appropriate when they do not belong in GitHub. Do not create Library copies of authoritative GitHub documents merely for handoff; duplicate authorities become stale.

When Library is unavailable, Codex provides downloadable local output files and states the limitation. Multiple deliverables are packaged in one cleanly named ZIP by default. A single file is also zipped when bypassing document-preview behavior materially improves downloading. Files inside ZIPs use clean, stable names without copy-number suffixes where practical. Library and ZIP handoffs must never contain secrets, tokens, credentials, cookies, MFA codes, recovery material, or unredacted sensitive authentication evidence.

## Work classification and proportional closeout

Classify every meaningful task before implementation. Codex may recommend reclassification if the work grows, but the product owner decides.

### Patch

A small, bounded correction. Closeout normally includes focused tests or checks, relevant documentation review, follow-up capture, changelog review, and deployment disposition. A milestone folder is not required by default.

### Feature or enhancement

A meaningful change within one or more subsystems. Closeout normally includes a full documentation-impact review, current-state and changelog review, Issue and backlog disposition, acceptance evidence where useful, and a milestone record only when justified.

### Milestone

A major release, migration, architecture change, locked baseline, or independently significant body of work. Closeout normally includes the full Definition of Done; milestone closeout records; exact SHA and pull request; deployment status; supersession review; Issue and backlog reconciliation; current-state and changelog updates; repository-structure review; and a tag or release where appropriate.

Detailed milestone expectations are in [docs/history/README.md](history/README.md).

## Documentation and operational closeout timing

Implementation pull requests update the specifications, security guidance, operating instructions, and other documents required to review the implementation accurately. If deployment remains necessary, the changelog and milestone record must say `implementation complete; deployment pending` or use equally explicit wording.

After the implementation is merged, deployment is separately approved, and production is verified, final production-state claims, operational acceptance evidence, artifact manifests, and milestone closeout are completed in a separate documentation task and pull request. Failed attempts may remain as chronological evidence, but provisional evidence is not final closeout evidence.

Merge approval, deployment approval, and final closeout are separate steps. A documentation-only post-deployment closeout pull request does not itself require deployment.

## Standard closeout flow

1. Codex completes the approved work and validation.
2. Codex reviews documentation and governance impact.
3. Codex updates affected current documents within scope.
4. Codex identifies newly discovered bugs, enhancements, cleanup, deferred decisions, architecture concerns, documentation gaps, security concerns, and future work.
5. Codex classifies each item and proposes GitHub Issues for actionable out-of-scope work.
6. The product owner approves, rejects, combines, postpones, or reprioritizes those proposals.
7. Codex creates only explicitly approved Issues, with appropriate labels and links.
8. Codex updates implementation-facing documentation and marks deployment-dependent records as pending when applicable.
9. The draft implementation pull request is reviewed and merged only after separate approval.
10. Deployment occurs only after its own approval.
11. When deployment is required, Codex completes final production-state and milestone evidence in a separate post-deployment documentation task and draft pull request.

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
