# Documentation authority

**Status: Current — Normative**

## Authority domains

Each source has one governing domain. Cross-references may summarize another source, but they do not create a second authority.

| Source | Governing domain |
|---|---|
| ChatGPT Project Orientation and ChatGPT Project Operating Playbook | ChatGPT Project behavior, product-owner support, and Project-to-Codex routing. These sources are external to repository authority and should not be supplied to ordinary Codex tasks. |
| [AGENTS.md](../AGENTS.md) | Mandatory repository-agent execution rules, including baseline, branch, validation, publication, reporting, and proportional closeout safeguards. |
| [docs/OWNER_WORKFLOW.md](OWNER_WORKFLOW.md) | Cross-system owner procedure: roles, approvals, capability routing, actor handoffs, lifecycle transitions, deployment handoff, acceptance, and operational closure. |
| [docs/history/README.md](history/README.md) | Work classification, milestone and closeout evidence, evidence chronology, and final-head recording standards. |
| Current app, catalog, and GPT documents | Intended behavior within their named subsystem. |
| [Workflow improvements](history/workflow-improvements/README.md) | Canonical, non-controlling process-analysis records: observation procedure, active register, promotion rationale, authoritative destinations, and yearly archive history. They do not govern ordinary repository work after a rule is promoted. |
| Milestone and archive records | Historical evidence. They are not automatically current authority. |

When approved Project-source requirements are being promoted into repository governance, treat them as migration inputs only. Map each requirement to its final repository authority; do not preserve the Project source as a parallel engineering authority.

## Hierarchy

1. Deployed validators and Firestore rules govern what production currently accepts.
2. Current repository implementation is the implementation baseline.
3. The current governing document for a domain controls intended procedure or behavior in that domain.
4. Current app, catalog, and GPT documents define intended subsystem behavior.
5. Machine-readable schemas and manifests retain their implementation role.
6. Milestone and archive records are historical evidence, not automatically current authority.
7. Archived documents must name their replacement.
8. Material conflicts are recorded and never silently normalized.

Statuses used here are: **Current — Normative**, **Current — Reference**, **Current — Deployment artifact**, **Executable authority**, **Historical evidence**, **Archived — Superseded**, and **Backlog — Unimplemented**. **Current — Normative** governs its stated domain. **Current — Reference** summarizes current state but does not override a normative source. When intended documentation conflicts with executable behavior, record the conflict, treat executable behavior as runtime authority, and resolve the intended state through a reviewed change.

## Conflict and duplication rule

Place each durable rule in the narrowest authoritative source that owns it. Other documents should link to that rule and include only the context their own audience needs. If two current sources appear to govern the same matter, identify the correct domain owner, reconcile the wording, and remove avoidable duplication through review rather than choosing silently.
