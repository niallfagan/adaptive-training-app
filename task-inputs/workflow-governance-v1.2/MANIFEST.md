# Workflow Governance v1.2 Reference Inputs

**Reference branch:** `task-input/workflow-governance-v1.2`  
**Required base `main` SHA:** `693b08d22ce62cf6d7bfab183674520cc99df42e`  
**Purpose:** Temporary, non-controlling source inputs for the repository-governance task.

| Source file | Reference-branch path | SHA-256 | Git blob SHA |
| --- | --- | --- | --- |
| `STRENGTH_AI_PROJECT_ORIENTATION.md` | `task-inputs/workflow-governance-v1.2/STRENGTH_AI_PROJECT_ORIENTATION.md` | `b2c6daa9d58f54d51debbbdb4cef93bd3ccae9854ce1222c824551376ae82dcf` | `bef316020c09747c4e83527aed1d823705a16f3e` |
| `STRENGTH_AI_CHATGPT_PROJECT_OPERATING_PLAYBOOK.md` | `task-inputs/workflow-governance-v1.2/STRENGTH_AI_CHATGPT_PROJECT_OPERATING_PLAYBOOK.md` | `a0a309bdfddd78e90db454f5cc59f2beff5fc45244352381fe992fb936a269cb` | `b061f9a99f050a705a1c41735b52179ebe40a756` |
| `STRENGTH_AI_WORKFLOW_IMPROVEMENT_OBSERVATION_LOG.md` | `task-inputs/workflow-governance-v1.2/STRENGTH_AI_WORKFLOW_IMPROVEMENT_OBSERVATION_LOG.md` | `6a8aadd5c57e0fb6481190ca0de79982513b5c6101882f51246adb78763f2f4f` | `90e968f88281e37549f20c285f23c5917f9c5cf7` |

## Authority and ancestry

- These files are reference inputs only. They do not independently govern the repository.
- The later implementation branch must be rooted directly at the verified base `main` SHA, not at any commit on this reference branch.
- This reference branch and its commits must remain outside the implementation branch ancestry, implementation diff, and pull request.
- Codex should reconcile these approved source inputs with the repository's current governing hierarchy and place each accepted rule in the appropriate authoritative destination.
- This branch may be deleted after the governance work is accepted or abandoned.
- No secret, credential, production data, or private authentication evidence is included.
