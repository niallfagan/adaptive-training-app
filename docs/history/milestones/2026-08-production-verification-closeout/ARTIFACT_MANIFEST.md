# Production verification enhancement artifact manifest

## Durable repository sources

| Artifact | Purpose |
|---|---|
| PR [#47](https://github.com/niallfagan/adaptive-training-app/pull/47) at accepted head `2e25a0c2ad422c8b3cb55341f3605f8420f5f768` | Authoritative implementation diff, review identity, and validation summary |
| Squash commit [`f8b2c9622199a1853efe3665c3b78b4b56e1a3ed`](https://github.com/niallfagan/adaptive-training-app/commit/f8b2c9622199a1853efe3665c3b78b4b56e1a3ed) | Exact repository revision deployed to Hosting |
| `.github/actions/deploy-production/action.yml` | Exact build identity, bounded Hosting smoke verification, fail-closed audit, and artifact upload |
| `.github/workflows/deploy-hosting-production.yml` | Deliberate exact-current-main Hosting deployment boundary |
| `scripts/verify-live-hosting.mjs` | Public marker and app-shell verifier |
| `scripts/write-deployment-audit.mjs` | Structurally validated fail-closed deployment audit writer |
| `scripts/validate-revert-pr.mjs` | Checked single-boundary revert-PR verifier |
| `docs/app/current/DEPLOYMENT_AND_OPERATIONS.md` | Current reusable operations and recovery guidance |
| `docs/app/current/DEPLOYMENT_SECURITY.md` | Current normative authorization and security controls |
| `docs/history/milestones/2026-08-production-verification-closeout/CLOSEOUT.md` | Final operational, documentation, Issue, backlog, supersession, structure, and acceptance disposition |
| `docs/history/milestones/2026-08-production-verification-closeout/ACCEPTANCE_EVIDENCE.md` | Chronological implementation, deployment, live-inspection, owner-acceptance, and closeout evidence |
| Closeout Draft PR [#48](https://github.com/niallfagan/adaptive-training-app/pull/48) | Authoritative final closeout head, diff, checks, review state, and merge disposition |

## External implementation and deployment evidence

| Reference | Exact identity and disposition |
|---|---|
| Pull-request validation | [Run 31053612314](https://github.com/niallfagan/adaptive-training-app/actions/runs/31053612314), passed for accepted implementation head |
| Production-isolated browser validation | [Run 31053612330](https://github.com/niallfagan/adaptive-training-app/actions/runs/31053612330), passed on Node.js 22 for accepted implementation head |
| Browser evidence artifact | `browser-evidence-pr-47-2e25a0c2ad422c8b3cb55341f3605f8420f5f768-run-31053612330-attempt-1`; ID `8949472042`; digest `sha256:1561285c44ffb9270ca9b2a93d1d7bdeedde1a03ddf50106944f08be40af167c`; expired or expires 2026-08-08 |
| Hosting first live release | [Run 31060147406](https://github.com/niallfagan/adaptive-training-app/actions/runs/31060147406), attempt 1, successful, `main`, exact SHA `f8b2c9622199a1853efe3665c3b78b4b56e1a3ed` |
| Hosting deployment artifact | `deployment-record-hosting-31060147406-deploy`; ID `8951790578`; digest `sha256:d09b278eaefa8157beb5c0a8799ae59160a1e9effe7d9562394093d1777a1bfe`; 957 bytes; expires 2026-11-04 |
| Deployment artifact contents | `deployment-record.json` and `hosting-smoke-record.json`; project `adaptive-training-app-48892`; project number `898248463756`; boundary `hosting:adaptive-training-app-48892`; exact SHA/run/attempt; deployment, smoke, and overall success; smoke attempt 1 |
| Public live marker read | HTTP 200; `application/json`; `Cache-Control: no-store, max-age=0, must-revalidate`; exact SHA `f8b2c9622199a1853efe3665c3b78b4b56e1a3ed`; run `31060147406`; attempt 1 |
| Authenticated live inspection | Online/cloud-synced render, Settings navigation, successful reload, no visible alert, and no production record created or changed; owner accepted completion on 2026-08-05 America/Chicago |

## External handoff and omitted duplicates

The temporary external handoff `strength-ai-production-verification-handoff.md` was read from the prior review task and reconciled with independent GitHub PR, commit, job, artifact metadata, and artifact-content checks. It is not copied into the repository because GitHub documentation is the durable authority and a duplicate handoff would drift.

The deployment ZIP, browser ZIP, screenshots, traces, logs, live marker payload, cookies, browser storage, credentials, tokens, secrets, personal identifiers, and production user data are intentionally omitted. The artifact files are temporary external evidence; this manifest preserves only their non-sensitive identities, digests, expiry, and material conclusions. No repository ZIP is produced.

No source is archived or superseded by this closeout. No tag or GitHub Release is required for this enhancement. The documentation-only closeout commit and Draft PR are distinct from the deployed application commit and require no deployment.
