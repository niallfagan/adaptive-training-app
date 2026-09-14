# Lessons from iteration

**Status: Non-controlling derivative/reference.** Historical observations explain design choices; current authorities govern the source project. References below are locators in [SOURCE_MAP.md](SOURCE_MAP.md), not instructions to retrieve private history before using the kit.

## Failure modes and proportionate remedies

| Failure mode | What goes wrong | Reusable response | Limit or project-specific choice |
|---|---|---|---|
| Excessive owner checkpoints | Every ordinary failure or correction waits for the owner despite an agreed outcome | One appropriate launch; autonomous engineering iteration; escalation only for scope, authority, product decisions or real blockers | Source WI-2026-12 combines bounded live actions for a sole-user project; do not export that risk tolerance |
| Duplicated authority | Prompts, Project notes and repository docs independently restate the same rule and drift | One narrow current owner; links elsewhere; source-to-destination map when promoting rules | Source WI-2026-01 and WI-2026-10 motivate subtraction, not another mandatory standards checklist |
| Stale documentation | A summary says deployment or review is pending after later evidence changes the state | Date and scope summaries; inspect authoritative external state; update relevant current sources while preserving chronology | Current docs are not telemetry; reading one historical success never grants later authority |
| Over-prescriptive task prompts | The coordinator dictates files/tests before repository investigation, then requires approval for routine changes | Brief specifies outcome, constraints, sources, authority and evidence; engineer owns plan | Source WI-2026-07; detailed acceptance decisions remain binding even when prompts are short |
| Weak handoffs | The next actor lacks a revision, permission boundary, input file or usable evidence route | Actor, action, authority, target and evidence together; verify the consumer-facing artifact | Source WI-2026-04 and WI-2026-06; choose environments by actual durability/capability, not brand |
| False completion claims | Green tests, merge, timer expiry or a submitted write is reported as the whole outcome | Evidence-bound states; cross-layer traceability; explicit uncertainty; confirm external results | Source WI-2026-11; self-review cannot masquerade as independent acceptance |
| Over-engineering governance | Each miss adds a mandatory form, tool or gate; a small project inherits an audit program | Diagnose root cause first; require a useful question each artifact answers; add controls at risk triggers | Synthesis from proportional validation and promotion review; no number of templates proves maturity |
| Happy-path-only acceptance | A convenient fixture passes while correction, stale input, reload or history is broken | Acceptance-derived negatives; trace actual user paths; distinct adversarial sweep | Source WI-2026-11; no universal matrix or fixed test count |
| Authority mistaken for capability | A policy allows a release loop, but no route can dispatch, identify or recover it safely | Preflight the actor/tool path and required evidence; report the exact missing capability | Current owner workflow; do not weaken guards or invent infrastructure to avoid a blocker |
| Runtime instructions mistaken for engineering policy | A product agent's persona or customer payload redirects repository work | Treat product prompts as behavior constraints/data; keep engineering and runtime authority distinct | Strength AI's coaching GPT is the example; the boundary applies even without an LLM runtime |
| Reference material leaks into the implementation | Temporary instructions, obsolete designs or private payloads enter ancestry or become current rules | Pin and classify inputs; branch from the implementation base; disposition and ancestry checks | Private reference branches are one transport, not mandatory for every attachment |

The stale-documentation and over-engineering rows are editorial deductions from the current conflict, chronology, proportionality and promotion rules. They are not claims that a separate historical incident was independently audited for this kit. Other rows name the relevant recorded lesson or current safeguard in the source map.

## What to generalize, make optional or leave behind

| Carry across as a principle | Choose locally or add only with risk | Deliberately not copied |
|---|---|---|
| Owner outcome/authority versus engineering ownership | Whether a separate coordinating project or reviewer role is useful | Private coaching doctrine, athlete policy, locked GPT text |
| Verified repository/base and scoped diff | Actual branch name, branch prefix, hosting provider and merge method | Source baseline as the receiver's required starting SHA |
| Durable publication and confirmed identity | Local versus hosted environment based on proven capabilities | Strength AI Desktop/Cloud routing restrictions and account/session routes |
| Evidence before claims and acceptance-shaped tests | Runtime version, test framework, repeatability strategy | Node version, Firebase ports/project IDs, browser install commands |
| Synthetic test isolation and real-record protection | Staging architecture, trusted test markers and cleanup design | Single-user staging deferral, exact marker field, genuine-record identifiers |
| Least privilege, exact release identity and verified recovery | CI trigger model, workload federation provider, rollout/rollback technology | Existing IAM bindings, service identities, workflows and production URLs |
| Clear, bounded authority with expiry if delegated | Whether release loops or automatic closeout grants are appropriate at all | Canonical Strength AI launch/acceptance phrases and automatic authority transitions |
| Distinct current/history/archive, source maps when migrating | Milestone folders, manifests, tags/releases, observation registers | Entire source governance documents, historical ZIPs and chat transcripts |

## A maintenance test for every new rule

State the prevented failure, evidence that the failure matters, narrow owner, enforcement or verification path, and cost of the rule. Check whether existing guidance already covers it. A one-time tool failure or execution miss can be resolved without governance text. A high-consequence single event can justify a safeguard before recurrence. If a rule is adopted, remove obsolete/duplicate wording and later check whether it improved work; a growing rule count is not success.
