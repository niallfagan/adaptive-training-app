# Workflow Governance v1.3 Reference-Input Manifest

**Reference branch:** `task-input/workflow-governance-v1.3`  
**Required implementation baseline:** `main` at `693b08d22ce62cf6d7bfab183674520cc99df42e`  
**Purpose:** Temporary, non-controlling source inputs for a replacement repository-governance task.  
**Final reference-head SHA:** supplied and pinned in the Codex prompt after this package is complete; a file inside the commit is not required to contain its own commit SHA.

## Package structure

This branch contains the exact v1.2 source package under `task-inputs/workflow-governance-v1.2/` and exact v1.2-to-v1.3 patches under `task-inputs/workflow-governance-v1.3/`.

To obtain the effective v1.3 sources, Codex may copy the three v1.2 files into a disposable directory outside the implementation worktree, apply the corresponding patches, and verify the target SHA-256 values below. Codex may also inspect the base files and patches directly when reconstruction is unnecessary.

Do not apply these patches to repository files merely because they reconstruct the Project sources. The reconstructed Project sources are migration or decision inputs, not intended durable repository artifacts.

| Effective source | v1.2 base path and SHA-256 | v1.3 patch path, SHA-256, and Git blob | Target v1.3 SHA-256 | Required disposition |
| --- | --- | --- | --- | --- |
| `STRENGTH_AI_PROJECT_ORIENTATION.md` | `task-inputs/workflow-governance-v1.2/STRENGTH_AI_PROJECT_ORIENTATION.md` — `b2c6daa9d58f54d51debbbdb4cef93bd3ccae9854ce1222c824551376ae82dcf` | `task-inputs/workflow-governance-v1.3/STRENGTH_AI_PROJECT_ORIENTATION_v1.2_to_v1.3.patch` — `6f3ea0bc5cb9863adf45f3e926f2cb91f7229314b3f24b5ca212d5243790939d` — blob `a74093155615d51b39cc614405ff4746faf24110` | `e1480763f0267af0a5aebab895ecb2836d7ecf618200d84254e44eb60e4d199d` | **Migration or decision source.** Extract and reconcile only the approved repository-relevant rules; do not copy the Project source wholesale. |
| `STRENGTH_AI_CHATGPT_PROJECT_OPERATING_PLAYBOOK.md` | `task-inputs/workflow-governance-v1.2/STRENGTH_AI_CHATGPT_PROJECT_OPERATING_PLAYBOOK.md` — `a0a309bdfddd78e90db454f5cc59f2beff5fc45244352381fe992fb936a269cb` | `task-inputs/workflow-governance-v1.3/STRENGTH_AI_CHATGPT_PROJECT_OPERATING_PLAYBOOK_v1.2_to_v1.3.patch` — `ed09fed3a7ca5b47f3489814768922248003a8e532e000d89de7d92b6e36ebea` — blob `dd1c4e645bef90f090d7e2824c875503e78081c0` | `14e064077c740536b273db5c52c7a5bc8c1553c2c1c874c3803e6a5910dcbd96` | **Migration or decision source.** Promote the repository-side procedure into the appropriate authorities; do not copy the Project source wholesale. |
| `STRENGTH_AI_WORKFLOW_IMPROVEMENT_OBSERVATION_LOG.md` | `task-inputs/workflow-governance-v1.2/STRENGTH_AI_WORKFLOW_IMPROVEMENT_OBSERVATION_LOG.md` — `6a8aadd5c57e0fb6481190ca0de79982513b5c6101882f51246adb78763f2f4f` | `task-inputs/workflow-governance-v1.3/STRENGTH_AI_WORKFLOW_IMPROVEMENT_OBSERVATION_LOG_refinement.patch` — `1976f761dc49a54dbe24ff658a055e72640277ea034fed5aa5dbaa5a8127d149` — blob `c4cfbeb7fffcbd463e8880c88ca5cea8b4a2a452` | `983f67cb91d4d4dab2885459f3916dd14ffd98476f0e58944d899680a336d515` | **Migration or decision source.** Use as the approved migration source for the canonical workflow-improvement family; do not copy it wholesale as a current status file. |

## Authority and ancestry

- The Codex task prompt governs the approved repository outcome and supplies the pinned final reference-head SHA.
- These files and patches are reference inputs only. They do not independently govern the repository.
- The implementation branch must be created directly from the verified `main` baseline, not from this reference branch or any of its commits.
- Codex must not merge, rebase, cherry-pick, or otherwise import this branch’s ancestry merely to obtain the inputs.
- The reference branch, its commits, and all `task-inputs/` paths must remain outside the implementation ancestry, diff, and pull request.
- Codex must document the final disposition of each input and map every accepted repository-relevant requirement to an authoritative destination or explain its exclusion.
- This branch may be deleted after the replacement governance task is accepted and merged, or after it is abandoned.
- No secret, credential, production data, or private authentication evidence is included.
