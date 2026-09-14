# Governance architecture and reasoning

**Status: Non-controlling derivative/reference.** These are design patterns for adaptation, not operational Strength AI instructions.

## Roles

| Actor | Owns | Boundary |
|---|---|---|
| Product owner | Outcome, priority, scope, consequential tradeoffs, acceptance, merge and release authority | Supplies decisions; need not select files, debug failures or prescribe test counts |
| Coordinating agent or project, if useful | Product clarification, continuity, decision support, actor routing and review coordination | Does not silently narrow granted authority or become an engineering micromanager |
| Codex or other engineering agent | Repository investigation, technical plan, implementation, debugging, validation, needed docs and confirmed publication | Operates inside approved scope; capability alone grants no authority |
| Independent reviewer, when warranted | Challenges the actual candidate diff and evidence against the outcome | Records the exact reviewed revision and limitations; implementation self-review is not independent acceptance |
| Runtime agent, if present | Product behavior and permitted runtime tool/API actions | Its persona, prompts and customer content are product inputs, not repository-engineering governance |

One person may hold several roles; the decisions still differ. Name actors explicitly in handoffs. The Strength AI source uses a private coaching GPT and a ChatGPT Project. Those are examples, not required components of an agent project.

## Authority and placement

A rule needs an owner and a purpose. A small project may combine several domains in one short README; mature projects can split them without creating competing copies.

| Information | Natural home | What other surfaces should carry |
|---|---|---|
| Repository execution, baseline, branch, validation and publication discipline | Root agent instructions | Links and task-specific exceptions |
| Product/owner decisions, launch thresholds, consequential authority, handoffs | Owner workflow or README policy | Explicit current task grant and variables |
| Product behavior and interface contracts | Current subsystem specification | A concise task outcome plus source locator |
| Test/reset commands, ports, safeguards, technical recovery | Narrow testing or operations guide near the subsystem | Applicability and a link, not copied commands in every governance file |
| Rule ownership and conflict resolution | Documentation-authority map | Entry-point navigation |
| Implemented or deployed facts | Verified implementation/configuration and dated evidence | Summaries that identify their revision and limits |
| Past decisions, acceptance and discarded designs | History; superseded documents in archive | Status, replacement, minimum useful rationale |
| Actionable unfinished work | Issues or equivalent durable tracker | Backlog context with links, not duplicate mutable descriptions |
| Task-specific outcome, constraints and permissions | Task brief | Reference to standing rules; no wholesale rulebook copy |
| Coordination style and product-owner support | Coordinating project's own instructions | Only relevant decisions cross into repository truth |

Root instructions should answer “how do I work safely in this repository?” A product spec answers “what behavior is intended?” A runtime prompt answers “how should this product agent behave?” A task brief answers “what is authorized now?” Combining these creates accidental authority and makes routine changes harder to reason about.

## Truth and intent

Executable behavior establishes what the system currently does or accepts; a current specification establishes intended behavior. Neither fact erases the other. A mismatch is a discrepancy to investigate, not permission to rewrite a requirement to match a defect. Check the enforcing layer: a frontend affordance or runtime-agent instruction does not prove backend authorization or storage immutability.

Dated state summaries help orientation but are not live telemetry. “Deployment workflow exists,” “workflow succeeded,” “exact build is serving,” and “the owner accepted behavior” are different observations. Keep source records with the revision, environment and time for which they are valid.

## Small surface, strong boundaries

Prefer a short invariant plus a maintained technical link to repeated detailed procedures. Documentation is not an enforcement mechanism: checks, permissions and transactions must implement relevant safeguards. A checklist cannot compensate for a merge tool that does not guard the intended head or a test harness that falls back to production.

Use scoped instructions for local technical differences, not separate constitutions. Use source maps when migrating substantial governance so every material source requirement has one final home or an explicit exclusion. Keep temporary decision/reference material separate from active instructions and committed product sources until its intended disposition is settled.

## Change governance without growing it by default

Classify a process failure before adding a rule: missing instruction, execution miss, tool limitation, routing failure, ordinary defect, review finding or reporting mismatch. An existing rule ignored once usually needs corrected execution. A capability gap needs a capable route. A recurring instruction gap may warrant one narrowly owned rule.

For a material governance change, map source requirements, identify the owner, check for conflicting/duplicate text, update links and status, retire obsolete wording and name replacements. Obtain owner decisions only for actual authority/scope changes under the receiver's policy. Historical observations remain non-controlling even after a lesson is adopted; the adopted rule lives in its current owner document.

The kit itself applies this boundary: it sits in Strength AI's non-controlling process-reference family, does not join ordinary task reading, and cannot amend that repository's operating policy. Its templates become the receiver's policy only through deliberate adaptation and adoption.
