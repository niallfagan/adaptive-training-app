# Catalog v1.2 Polish Migration Deployment

This package preserves all existing canonical equipment IDs, adds only `ez_curl_bar`, adds exactly six exercises, removes stale implicit/blocked equipment IDs from training-location documents, and updates the location picker presentation.

## Pre-deployment validation

```bash
npm ci
npm run lint
npm run build
(cd functions && npm ci && npm run build)
node scripts/catalog/test_catalog_v1_2_polish.cjs
```

## Production dry run

```bash
node scripts/catalog/migrate_catalog_v1_2_polish.cjs \
  --project-id=adaptive-training-app-48892 \
  --user-id=Jt7E7kVfzvguieVn5HgktirqBzJ2
```

Review the reported location changes. The dry run performs no writes.

## Single batched production migration

```bash
node scripts/catalog/migrate_catalog_v1_2_polish.cjs \
  --project-id=adaptive-training-app-48892 \
  --user-id=Jt7E7kVfzvguieVn5HgktirqBzJ2 \
  --apply
```

The script backs up affected pre-migration location state before writing, upserts Catalog v1.2 exercises and aliases, cleans only stale blocked location equipment IDs, updates catalog state, and verifies workout/readiness document counts did not change.

## Deploy application and Functions

```bash
firebase deploy --only functions,hosting
```

## Required live checks

1. Open and save Home.
2. Open and save Shellbourne.
3. Confirm no unknown equipment-ID error appears.
4. Confirm the picker uses the new Location View groups and order.
5. Confirm `Air / Assault Bike`, `TRX Bands`, and `EZ Curl Bar` display correctly.
6. Confirm the six new canonical exercises resolve through the exercise-library API.
7. Confirm workout and readiness counts remain unchanged.
