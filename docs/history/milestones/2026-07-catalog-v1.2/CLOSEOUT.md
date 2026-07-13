# Catalog v1.2 milestone closeout

**Status: Historical evidence — accepted production baseline**

The formal package records Catalog v1.2 as deployed and accepted in July 2026 at production repository SHA `69f8d22`, with catalog/API schema 1.2. Production build, Functions build, static acceptance, migration dry run/apply, idempotency, Hosting/Functions deployment, location save, live status, bounded reads, and fresh-chat GPT read-only acceptance all passed.

The accepted state was 452 active canonical exercises, 72 controlled equipment records, 794 aliases/search records, 205 migration/reconciliation rows, and zero alternatives. Workout, readiness, and workout-import counts remained zero during migration. Home and Shellbourne remained active, with Shellbourne selected as default at closeout.

The migration created `catalog/backups/v1.2/2026-07-06T15-53-41-520Z/pre-migration.json` before writes. A second dry run returned no location changes. Historical workouts/readiness were not rewritten.

Six exercises were added: EX0464 Cable Kickback (`cable_station`), EX0465 Cable Hip Abduction (`cable_station`), EX0466 Cable Hip Adduction (`cable_station`), EX0467 EZ-Bar Curl (`ez_curl_bar`), EX0468 EZ-Bar Skull Crusher (`ez_curl_bar`, `bench_flat`), and EX0469 EZ-Bar Reverse Curl (`ez_curl_bar`). The only new equipment record was `ez_curl_bar`.

Accepted mappings/presentation were `suspension_strap` → `suspension_trainer`, displayed as “TRX Bands,” and `air_bike` displayed as “Air / Assault Bike.” `bodyweight`, `floor_space`, `wall`, and `outdoor_space` were removed from location values. Floor, `carry_space`, and `ankle_strap` were not added, and cable attachments were not tracked. Bodyweight, ordinary floor/wall access, carry space, and cable attachments are not equipment records.

Current executable files supersede this evidence. Package GPT/app specifications and the old handoff prompt were not installed as current authority.
