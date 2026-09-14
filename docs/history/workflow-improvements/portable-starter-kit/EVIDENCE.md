# Proof, acceptance and documentation discipline

**Status: Non-controlling derivative/reference.** Adapt the depth to the receiving project's consequences.

## Choose proof from the outcome

Start with observable acceptance criteria and plausible failure modes. Select the smallest set of checks capable of disproving the result. Use representative positives and meaningful negatives, not only fixtures generated from the same mappings the implementation uses. Count test results separately from requirements actually covered.

| Change | Useful proof | Insufficient substitute |
|---|---|---|
| Documentation/governance | Link and inventory checks; authority/contradiction review; fresh-reader walkthrough | App build passing |
| Pure transformation or validator | Realistic inputs, boundaries, rejected inputs and compatibility examples | Tests that merely restate implementation branches |
| Rendered interaction | Operate and inspect the final interface; verify affected actions, accessibility, navigation and persistence | Source inspection, compilation, or screenshots generated but never viewed |
| Persistent lifecycle or API | Validation through mutation, persisted result, reload/read model, correction/closure; stale and unauthorized requests | A happy-path UI demonstration or isolated schema test |
| Test/isolation foundation | Intentional unsafe configurations rejected before effects; clean reset, full workflow and teardown; repeatability | A test config claiming to be local |

Run browser evidence when user-visible behavior or integrated runtime acceptance depends on it. Repeat after final corrections; run repeatability trials when reset, isolation or determinism is in scope or a result is unstable. Do not impose a fixed repeat count or viewport matrix on every task. Match local/runtime versions when the claim depends on parity; disclose a fallback and its narrow limits.

## Traceability for consequential work

Use [ACCEPTANCE.md.template](templates/ACCEPTANCE.md.template) before substantial implementation when persistent schema/migration, ownership/security, complex state transitions, several integrated surfaces or a large source set creates loss risk. The engineering agent maintains the map; it is not a routine owner approval artifact. A small patch may need only a brief checklist.

Each material requirement connects to representation, mutations, lifecycle, rendering, derived reads, authorization, immutable boundaries, stale writes, proof and uncertainty. Mark irrelevant concerns with a reason rather than inventing layers. If no representation or action path exists, the behavior is not implemented. If no check could falsify it, acceptance coverage is missing.

Example, fictional shared document tool: “The author can correct a saved draft title, and readers see the correction after reload.” Proof must connect author identity, title storage, update authorization, revision precondition, UI action, derived list title and reload. Include another user's attempted change and a stale update. A setter unit test cannot establish that readers see the final title. For an offline immutable parser, most of these layers are irrelevant.

## Distinct adversarial sweep

After ordinary implementation and validation, challenge consequential work separately against the original outcome. Trace representative actions all the way through validation, transaction/write, persisted result, reload/read model, history or runtime-agent output and correction/closure. Look for missing representation; lossy transitions; cancellation; early and ordinary finish; stale summaries; cross-layer disagreement; unauthorized or stale input; tests proving only convenient scenarios; and claims broader than executed evidence.

Correct in-scope deficiencies on the same valid branch and PR, repeat affected proof and reconcile the map. Return to the owner only for actual product/authority questions or scope changes. Label the sweep as self-review unless another independent reviewer actually performed it.

## Evidence record

Record exact source and tested revision, environment/runtime, date, command or scenario, material assertion, actual result, artifact locator, gaps and state. Distinguish local checks from CI, scripted assertions from exploratory inspection, generated screenshots from inspected ones, synthetic fixtures from production records and planned checks from completed checks.

Keep commands near the owning subsystem guide. A short evidence record can cite them with the exact scenario. Never claim success from dispatch, a submitted write, an unverified artifact or a stale review. For sensitive artifacts use an approved temporary store and retention policy, with redaction and access limits. Keep secrets, tokens, cookies, personal data and private authentication evidence out of repository and transfer packages.

## Documentation lifecycle and follow-up

Current intended contracts, executable behavior, dated reference summaries, deployment artifacts, historical evidence, superseded archive and unimplemented backlog have different roles. Use the [authority template](templates/DOCUMENTATION_AUTHORITY.md.template) to name them. Archive records name replacements; history records preserve what was true then. Never amend a historical result to imply it validated later corrections.

At handoff, review root orientation, current state, affected subsystem docs, changelog, Issues/backlog, evidence, supersession and structure. Update within authorized scope when the change makes a current document inaccurate. Otherwise record why no update is needed. Avoid an entry for every routine edit in a major state summary. A material milestone may justify closeout/evidence/manifest files; ordinary work does not require a folder of empty forms.

Classify every discovery: resolved in scope; proposed Issue; backlog context; accepted limitation; or not actionable. “Accepted limitation” needs an existing scope exclusion or identified owner acceptance when it affects the outcome; the agent cannot silently accept missing required behavior. Record proposals durably with evidence, expected result, impact, suggested labels/priority, dependencies and readiness. Do not create Issues without authority. Backlog is context, not an implementation queue that authorizes its own work.

Use [HANDOFF.md.template](templates/HANDOFF.md.template) for concise evidence and dispositions. Keep final published head evidence outside a self-hashing source file. For production-requiring work, formal closure follows verified deployment/recovery, required review, owner live acceptance and exact test-data cleanup; implementation documentation still belongs in the candidate PR.
