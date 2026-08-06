# Production verification enhancement acceptance evidence

## Evidence chronology

1. PR [#47](https://github.com/niallfagan/adaptive-training-app/pull/47) published the corrected implementation candidate at exact head `2e25a0c2ad422c8b3cb55341f3605f8420f5f768`.
2. Exact-head independent review accepted that candidate. PR validation [run 31053612314](https://github.com/niallfagan/adaptive-training-app/actions/runs/31053612314) and production-isolated browser [run 31053612330](https://github.com/niallfagan/adaptive-training-app/actions/runs/31053612330) passed; the browser workflow ran on Node.js 22.
3. The expected-head guarded squash merge produced `f8b2c9622199a1853efe3665c3b78b4b56e1a3ed` from prior verified `main` `51f2abf4ecbc43d1e013f0f2ed39586d8128b906`. The merge commit's tree equals the accepted head's tree.
4. Authorized Hosting-only [run 31060147406](https://github.com/niallfagan/adaptive-training-app/actions/runs/31060147406), attempt 1, completed successfully from `main` at the exact squash commit.
5. The deployment artifact recorded matching project, project number, boundary, SHA, run ID, run attempt, and deployment/smoke/overall success. Smoke passed on its first attempt.
6. A separate public read returned the matching non-cacheable build marker, and authenticated inspection confirmed the online/cloud-synced application, Settings navigation, successful route reload, and no visible alert without creating or changing a production record.
7. The product owner explicitly accepted the cumulative live result as complete on 2026-08-05 America/Chicago.
8. This fresh documentation-only task independently reconciled GitHub PR/commit state, workflow job and artifact metadata, artifact contents, the accepted external evidence handoff, current repository documentation, follow-up duplication, and final closeout requirements before changing repository files.

## Implementation validation accepted before release

- `npm test`: 40/40 deterministic fast tests passed, including absent, malformed, and non-success smoke evidence; stale-marker and missing-app-shell failures; cross-boundary rejection; a real later-main Git revert; and forged same-file-set wrong-content rejection.
- `npm run validate:production-functions`: passed.
- `npm run validate:production-release-controls`: passed.
- TypeScript validation and `npm run lint`: passed.
- Ordinary Vite build: passed and emitted no build marker.
- Exact-candidate metadata-populated Vite build: passed, emitted the expected marker, and excluded it from service-worker precaching.
- Functions TypeScript build: passed.
- Pinned YAML lint and extracted deployment-safety invariant validation: passed.
- Exact-candidate production-isolated browser workflow: passed on Node.js 22. Its temporary evidence artifact was `browser-evidence-pr-47-2e25a0c2ad422c8b3cb55341f3605f8420f5f768-run-31053612330-attempt-1`, ID `8949472042`, digest `sha256:1561285c44ffb9270ca9b2a93d1d7bdeedde1a03ddf50106944f08be40af167c`, with expiry 2026-08-08.

These checks established the represented implementation, negative-control, build-identity, workflow, rollback-verifier, and browser-fixture scenarios. They did not by themselves prove deployment or authenticated production behavior; those were established separately below.

## Independently reverified repository evidence

- The GitHub integration reported `f8b2c9622199a1853efe3665c3b78b4b56e1a3ed` as latest `main` and PR #47 as merged from exact head `2e25a0c2ad422c8b3cb55341f3605f8420f5f768` into that squash commit.
- Local ancestry inspection confirmed that the squash commit has sole parent `51f2abf4ecbc43d1e013f0f2ed39586d8128b906`.
- Local tree comparison confirmed the accepted head and squash commit have identical tree `f50d898717a2c5f0ca86c1d0083a31ddd9a482fc`.
- The clean closeout checkout, `origin/main`, the GitHub integration's latest commit, and the required baseline all matched `f8b2c9622199a1853efe3665c3b78b4b56e1a3ed` before documentation changes.

## Independently reverified deployment artifact

The GitHub integration reported Hosting job `92486124119` as completed successfully for run `31060147406`. Artifact `8951790578` was unexpired and had the expected name, digest, source branch `main`, and head SHA. Its downloaded contents were inspected in memory and contained:

- `deployment-record.json`: actor `niallfagan`; project `adaptive-training-app-48892`; project number `898248463756`; component `hosting`; workflow run `31060147406`; run attempt `1`; exact SHA `f8b2c9622199a1853efe3665c3b78b4b56e1a3ed`; boundary `hosting:adaptive-training-app-48892`; deployment `success`; smoke `success`; overall `success`; smoke attempts `1`.
- `hosting-smoke-record.json`: status `success`; attempts `1`; exact matching SHA, workflow run ID, and workflow run attempt.

The artifact expires on 2026-11-04. The durable manifest preserves its identity, digest, and material results after expiry; the downloadable ZIP is intentionally not committed.

## Public marker and authenticated inspection

The accepted external evidence handoff records a separate public marker read with HTTP 200, content type `application/json`, `Cache-Control: no-store, max-age=0, must-revalidate`, and the exact deployed SHA/run identity. This closeout did not repeat the production read because the owner directed that the successful live result be treated as accepted and that production inspection not be repeated.

Authenticated Chrome inspection rendered the application online and cloud-synced, navigated to Settings, reloaded successfully, and found no visible alert. It created or changed no production record. Chrome still lacks first-class page-error and network-request capture. Two identical initial browser-extension messaging-channel console errors did not recur during navigation/reload and produced no visible application failure; they are not evidence of a product defect unless reproduced in a product-owned context.

No marked test record was used, so marked-test cleanup was not applicable. No Functions, Firestore rules or indexes, IAM, secrets, live data, GitHub settings or plan, or Strength AI GPT configuration changed.

## Documentation-only closeout validation

- `npm ci`: completed from the committed lockfile so repository validation could run; only ignored dependency content was installed. The install's audit summary triggered the separate production-dependency proposed Issue in `CLOSEOUT.md`.
- `npm test`: 40/40 fast tests passed, including the checked production-release control compatibility test.
- Changed-document relative-link check: all relative targets in the eight changed or added Markdown files resolved.
- Stale-state search: no remaining enhancement-specific `current implementation candidate`, `marker is not live`, `currently deployed Hosting release predates`, or equivalent pending-language hit remained outside general lifecycle guidance and unrelated historical work.
- Duplicate follow-up search: no matching open GitHub Issue was found for the pinned action-runtime/toolchain warning or the production dependency audit finding.
- Upstream pin check: the exact pinned `actions/setup-node` and `google-github-actions/auth` `action.yml` files both still declare `runs.using: node20`.
- External evidence links: authenticated GitHub checks confirmed PR #47, the exact merge commit, implementation validation runs `31053612314` and `31053612330`, browser artifact `8949472042`, Hosting run `31060147406`, and deployment artifact `8951790578`; authoritative upstream reads confirmed both pinned action-definition links.
- Publication checkpoint: GitHub confirmed closeout Draft PR [#48](https://github.com/niallfagan/adaptive-training-app/pull/48) against base `main` at `f8b2c9622199a1853efe3665c3b78b4b56e1a3ed`, with only the eight intended documentation files. GitHub remains authoritative for the final closeout head after this self-reference is committed.
- `npm audit --omit=dev --json`: reported 16 production-graph advisories (6 high, 9 moderate, 1 low). This was classified as proposed security-maintenance follow-up rather than silently remediated or treated as proven exploitability.
- Independent closeout review: accepted PR #48 at head `6c7620fca98c9cf9c853a0581c99155f18976ed2` subject to correcting the artifact manifest from the nonexistent `scripts/validate-revert-pr.mjs` path to the repository's actual `scripts/verify-revert-pr.mjs`. Repository file, import, and release-control-validator inspection confirmed the correction, and the product owner authorized guarded squash merge of the corrected exact head.

Final changed-file, diff, ancestry, and working-tree checks are performed again on the exact published Draft PR head. The closeout changes no executable source, workflow, Firebase configuration, or production state, so application builds and browser tests add no material acceptance evidence and are not required.

## Acceptance status and residual uncertainty

Status: **operationally closed**. Exact-head implementation acceptance, expected-head guarded implementation merge, successful exact-SHA Hosting deployment and smoke verification, cumulative review, authenticated owner inspection, explicit completion acceptance, independent closeout review, deterministic review correction, and expected-head guarded closeout merge are complete. PR #48 is authoritative for the corrected final head and squash-merge identity.

Residual optional improvements are recorded in `docs/BACKLOG.md`. The pinned action-runtime/toolchain refresh and production-dependency security triage are proposed as GitHub Issues in `CLOSEOUT.md`; no Issue was created. These follow-ups do not change the already established implementation/deployment chronology, but the dependency advisories require separate prioritized investigation.
