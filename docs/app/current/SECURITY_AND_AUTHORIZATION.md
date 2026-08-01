# Security and authorization

**Status: Current — Normative**

Strength AI is private and effectively single-user. Browser access and Action access use different enforcement layers but converge on one authorized account.

## Browser and Firestore boundary

Firebase Authentication identifies the browser user. `firestore.rules` requires:

- a signed-in user;
- path UID equal to `request.auth.uid`;
- the configured verified owner identity enforced by the current rules;
- valid document IDs containing only letters, numbers, dashes, and underscores, maximum 128 characters;
- exact allowed field sets, types, ranges, and server-time invariants for client writes.

The repository must not reproduce unnecessary personal identifiers in documentation. The exact current authorization expression remains executable authority in `firestore.rules`.

## Firestore collection invariants

| Area | Current client-rule behavior |
|---|---|
| User profile | Authorized get/create/update; deletion forbidden; identity and creation fields protected |
| Exercises | Authorized get/list/create/update; deletion forbidden; shape/canonical fields validated |
| Exercise alternatives | Authorized get/list/create/update; deletion forbidden |
| Readiness | Authorized get/list/create/update; deletion forbidden; date, scale, location, and timestamp fields validated |
| Workouts | Authorized get/list/create/update; deletion requires explicit `isTestWorkout == true` |
| Workout exercises/sets | Authorized nested access with parent/path validation and strict record shapes; deletion requires an existing explicitly marked test parent |
| Training locations | Authorized get/list/create/update; deletion forbidden; supported schema versions and canonical equipment IDs enforced structurally |
| Training settings | Only the `training` document is directly accessible; list/delete forbidden |
| Program state | Authorized get/list/create/update; deletion forbidden |
| Import receipts | Authorized get/create/list; update forbidden; deletion requires an existing explicitly marked test parent |
| Schema-4 workout hierarchy | Authorized reads; direct creation is limited to an explicitly marked Planned test-workout batch and its validated initial block/exercise/set hierarchy; runtime and protocol-attempt create/update remain callable-only; hierarchy and attempt deletion require the existing strict test marker |

Firestore rules validate stored shapes and transitions. They do not query the canonical exercise collection to cross-check an exact `exerciseId`/`exerciseName` pair.

## Workout transitions

Rules and application logic distinguish Planned, In Progress, Completed, and Cancelled. Client updates must preserve immutable identity/creation fields and follow allowed lifecycle shapes. Starting a Planned workout records the transition to In Progress. Completion/cancellation close a session through the implemented UI/service flows. GPT write routes are narrower: create produces Planned, and revision requires the workout to remain Planned.

The optional `isTestWorkout` field must be boolean when present and cannot be added, removed, or changed by ordinary lifecycle updates. Only strict true authorizes cleanup; source, name, date, status, and a missing/false marker never do. The cleanup implementation keeps the marked parent present while deleting owned children, protocol attempts in any state, and receipts; chunks large operations below Firestore limits; re-queries the owned hierarchy; and only then deletes and verifies the parent. Direct client creation or update of protocol attempts remains denied, and an unmarked parent grants no attempt-deletion permission.

Schema-3 frontend workout execution uses partial parent updates for lifecycle transitions and set-log timestamp touches. The owner-only loader may directly create a schema-4 hierarchy only when the root is explicitly marked `isTestWorkout: true`, Planned at plan version 1, has no active protocol claim, and the same atomic batch supplies rule-valid initial descendants and receipt. Schema-4 execution still uses authenticated callable Functions, which bind the path UID to the authenticated caller and transactionally enforce active-clock, attempt, lifecycle, and resolution invariants. Neither execution flow reconstructs the workout root from untrusted client data.

No documentation statement overrides the deployed rules or backend transaction checks.

## Coaching API boundary

The private Function requires a bearer API key. `COACH_API_KEY` and `AUTHORIZED_USER_UID` are production secrets. Middleware performs a constant-time comparison and binds the request to the configured UID; callers cannot select another account.

Admin SDK access bypasses Firestore client rules, so route/service code is the authorization boundary for Actions. Read routes are bounded. Write routes are restricted to atomic Planned-workout creation and full plan revision.

## Secret Manager and repository safety

- keep production credentials in Secret Manager;
- use ignored, disposable values for local emulator testing;
- keep `.env.example` placeholder-only;
- never commit tokens, authorized UIDs, service-account keys, or revoked credentials;
- never print secret values in logs, screenshots, PRs, prompts, or knowledge files;
- rotate the API credential and redeploy the Function if exposure is suspected.

## Negative-test matrix

| Test | Expected result |
|---|---|
| Unauthenticated Firestore read/write | Denied |
| Authenticated user targeting another UID path | Denied |
| Unverified or unauthorized identity | Denied |
| Unknown/privilege field injection | Denied by allowed-key validation |
| Invalid/oversized document ID | Denied |
| Mutation of immutable `createdAt` or identity fields | Denied |
| Client-provided timestamp where server time is required | Denied |
| Invalid readiness enum/range/date | Denied |
| Invalid workout status or transition | Denied |
| Unsafe workout/exercise/set deletion | Denied |
| Null/non-boolean test marker or deletion based only on Imported/Custom GPT source | Denied |
| Missing/malformed/invalid API bearer token | `401 UNAUTHENTICATED` |
| Caller-supplied UID attempt | Ignored/not supported; configured UID remains authoritative |
| Unknown Action field or malformed envelope | `400 VALIDATION_ERROR` or `INVALID_REQUEST` |
| Reused request ID with different payload | Conflict; no partial write |
| Revision of non-Planned workout | Conflict; no replacement |
| Stale `expectedPlanVersion` | Conflict; no overwrite |
| Canonical ID/name mismatch | Backend validation failure |
| Location-equipment mismatch | GPT must prevent; backend does not yet fully enforce |
| Direct schema-4 client mutation | Initial owner-only marked-test creation is narrowly allowed; runtime mutation is denied and requires a callable Function |
| Concurrent schema-4 clock starts | Exactly one transaction succeeds; the competing claim is rejected |
| Finish with unresolved protocol work | Rejected unless the caller explicitly elects to skip unresolved work |

## Verification procedure

1. Run Firestore rules-unit tests/emulator checks for authorized and denied paths.
2. Build the frontend and Functions from a clean dependency install.
3. Exercise missing, malformed, incorrect, and correct bearer-auth cases without exposing credentials.
4. Verify Action reads cannot select a UID and remain bounded.
5. Verify create/revise failures leave no partial workout, child, set, or receipt state.
6. Verify logs and public errors exclude secrets and unnecessary personal data.
7. Record deployed rules/Function revision and negative-test results in the milestone or release evidence.

## Personal information

Readiness, workout history, pain notes, athlete preferences, locations, and account identity are private personal data. Store only what the product requires, keep access single-user under the current design, avoid copying live values into documentation/test fixtures, and treat future multi-user tenancy as a separate architecture milestone.
