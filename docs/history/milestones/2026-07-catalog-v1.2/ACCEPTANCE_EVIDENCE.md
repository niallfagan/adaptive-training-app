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

## Historical execution and post-migration checks

The deleted v1.2 deployment procedure recorded this pre-deployment sequence:

```bash
npm ci
npm run lint
npm run build
(cd functions && npm ci && npm run build)
node scripts/catalog/test_catalog_v1_2_polish.cjs
```

It then used `scripts/catalog/migrate_catalog_v1_2_polish.cjs` first without `--apply` and then, after review and authorization, with `--apply`, targeting `adaptive-training-app-48892`. The original owner UID is intentionally not repeated here; use `REPLACE_WITH_AUTHORIZED_USER_UID` only as a placeholder when reconstructing the historical command shape. These v1.2 commands are historical evidence and are not automatically safe for another catalog version.

The required post-migration sequence was:

1. open and save Home;
2. open and save Shellbourne;
3. confirm no unknown equipment-ID error;
4. confirm the picker uses the accepted Location View groups and ordering;
5. confirm `Air / Assault Bike`, `TRX Bands`, and `EZ Curl Bar` display correctly;
6. confirm EX0464–EX0469 resolve through the bounded exercise-library API;
7. confirm workout and readiness counts remain unchanged;
8. rerun the migration in dry-run mode and confirm `locationChanges: []`.

The formal closeout records successful builds, static acceptance, dry run, backed-up production migration, idempotent second dry run, Hosting/Functions deployment, Home save after the rule correction, live 1.2 status/counts, exact bounded six-exercise retrieval, and fresh-chat read-only GPT acceptance. It records Home and Shellbourne active with Shellbourne default, but does not separately claim a captured Shellbourne-save result beyond the required check sequence.

This evidence is transcribed from the supplied formal closeout package. It records completed production actions but is not independent live-state verification. Current operations must re-check Firebase and runtime state.
