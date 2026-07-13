# Catalog v1.2 acceptance evidence

**Status: Historical evidence**

| Checkpoint | Recorded result |
|---|---|
| Frontend production build | Passed |
| Cloud Functions TypeScript build | Passed |
| Static v1.2 acceptance suite | Passed |
| Firestore migration dry run | Passed; only intended location changes proposed |
| Production migration | Passed; backup created before writes |
| Idempotency | Passed; second dry run returned `locationChanges: []` |
| Hosting and Functions deployment | Passed |
| Location save | Passed for Home after Firestore-rule correction |
| Live status Action | Passed: schema/catalog 1.2, 452 exercises, structured equipment, no legacy fields |
| Bounded six-exercise read | Passed with exact IDs, names, and requirements |
| Fresh-chat GPT read-only acceptance | Passed; three read Actions, no write |

Accepted counts: 452 exercises; 72 equipment; 794 aliases; 205 migration/reconciliation rows; zero alternatives. Production SHA: `69f8d22`. Backup: `catalog/backups/v1.2/2026-07-06T15-53-41-520Z/pre-migration.json`.

Affected additions were EX0464–EX0469 and `ez_curl_bar`. Location cleanup removed `bodyweight`, `floor_space`, `wall`, and `outdoor_space`; mapped `suspension_strap` to `suspension_trainer`; and deliberately did not add floor, `carry_space`, `ankle_strap`, or cable attachments.

This evidence is transcribed from the supplied formal closeout package. It records completed production actions but is not independent live-state verification. Current operations must re-check Firebase and runtime state.
