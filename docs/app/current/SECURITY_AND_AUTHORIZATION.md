×N8¶‰žËkºwµçte routes are restricted to atomic Planned-workout creation and full plan revision.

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
| Missing/malformed/invalid API bearer token | `401 UNAUTHENTICATED` |
| Caller-supplied UID attempt | Ignored/not supported; configured UID remains authoritative |
| Unknown Action field or malformed envelope | `400 VALIDATION_ERROR` or `INVALID_REQUEST` |
| Reused request ID with different payload | Conflict; no partial write |
| Revision of non-Planned workout | Conflict; no replacement |
| Stale `expectedPlanVersion` | Conflict; no overwrite |
| Canonical ID/name mismatch | Backend validation failure |
| Location-equipment mismatch | GPT must prevent; backend does not yet fully enforce |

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
