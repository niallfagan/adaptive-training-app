#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const REPO = path.resolve(__dirname, '../..');
const GENERATED = path.join(REPO, 'catalog/generated/v1.1');

const EXPECTED = Object.freeze({
  catalogVersion: '1.1',
  exerciseCount: 446,
  equipmentCount: 71,
  aliasCount: 794,
  migrationCount: 205,
  releaseChecksum: '564eae4163f926b915ac9424b10b31aad38f97d898c2e629cac9bab5598d89e7',
  migrationId: 'catalog_v1_1',
});

function fail(message) {
  console.error(`ERROR: ${message}`);
  process.exit(1);
}

function readJson(filename) {
  const fullPath = path.join(GENERATED, filename);
  if (!fs.existsSync(fullPath)) {
    fail(`Missing generated artifact: ${fullPath}`);
  }

  try {
    return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  } catch (error) {
    fail(`Could not parse ${fullPath}: ${error.message}`);
  }
}

function parseArgs(argv) {
  const args = {
    apply: false,
    cleanCutover: false,
    validateOnly: false,
    userId: '',
    projectId: '',
    confirmation: '',
  };

  for (const arg of argv) {
    if (arg === '--apply') args.apply = true;
    else if (arg === '--clean-cutover') args.cleanCutover = true;
    else if (arg === '--validate-only') args.validateOnly = true;
    else if (arg.startsWith('--user-id=')) args.userId = arg.slice('--user-id='.length).trim();
    else if (arg.startsWith('--project-id=')) args.projectId = arg.slice('--project-id='.length).trim();
    else if (arg.startsWith('--confirm-clean-cutover=')) {
      args.confirmation = arg.slice('--confirm-clean-cutover='.length).trim();
    } else if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    } else {
      fail(`Unknown argument: ${arg}`);
    }
  }

  if (args.cleanCutover && !args.apply) {
    fail('--clean-cutover is permitted only with --apply.');
  }

  if (args.cleanCutover && args.confirmation !== 'CATALOG_V1_1') {
    fail(
      'Clean cutover requires --confirm-clean-cutover=CATALOG_V1_1.'
    );
  }

  return args;
}

function printHelp() {
  console.log(`
Catalog v1.1 Firestore migration tool

Local validation only:
  node scripts/catalog/migrate_catalog_v1_1.cjs --validate-only

Production dry-run (default; reads only):
  node scripts/catalog/migrate_catalog_v1_1.cjs \\
    --project-id=adaptive-training-app-48892 \\
    --user-id=<FIREBASE_UID>

Apply idempotent upserts, with no deletion:
  node scripts/catalog/migrate_catalog_v1_1.cjs \\
    --project-id=adaptive-training-app-48892 \\
    --user-id=<FIREBASE_UID> \\
    --apply

Apply clean cutover and delete stale exercise/alias documents:
  node scripts/catalog/migrate_catalog_v1_1.cjs \\
    --project-id=adaptive-training-app-48892 \\
    --user-id=<FIREBASE_UID> \\
    --apply \\
    --clean-cutover \\
    --confirm-clean-cutover=CATALOG_V1_1

Safety:
  - Default mode is dry-run.
  - --apply is required for writes.
  - Clean-cutover deletion requires a second exact confirmation flag.
  - Workouts, readiness, training locations, imports, and receipts are never modified.
  - Equipment definitions remain source-controlled and are not written to Firestore.
`);
}

function assertUnique(items, key, label) {
  const seen = new Set();
  for (const item of items) {
    const value = item[key];
    if (typeof value !== 'string' || value.trim() === '') {
      fail(`${label} contains a blank ${key}.`);
    }
    if (seen.has(value)) {
      fail(`${label} contains duplicate ${key}: ${value}`);
    }
    seen.add(value);
  }
}

function validateArtifacts() {
  const exercises = readJson('exerciseCatalog.json');
  const equipment = readJson('equipmentCatalog.json');
  const aliases = readJson('exerciseAliases.json');
  const manifest = readJson('catalogManifest.json');

  if (!Array.isArray(exercises) || exercises.length !== EXPECTED.exerciseCount) {
    fail(`Expected ${EXPECTED.exerciseCount} exercises; found ${exercises.length}.`);
  }
  if (!Array.isArray(equipment) || equipment.length !== EXPECTED.equipmentCount) {
    fail(`Expected ${EXPECTED.equipmentCount} equipment records; found ${equipment.length}.`);
  }
  if (!Array.isArray(aliases) || aliases.length !== EXPECTED.aliasCount) {
    fail(`Expected ${EXPECTED.aliasCount} alias records; found ${aliases.length}.`);
  }

  if (manifest.catalogVersion !== EXPECTED.catalogVersion) {
    fail(`Unexpected manifest catalogVersion: ${manifest.catalogVersion}`);
  }
  if (manifest.releaseChecksum !== EXPECTED.releaseChecksum) {
    fail(`Unexpected release checksum: ${manifest.releaseChecksum}`);
  }
  if (manifest.counts?.activeExercises !== EXPECTED.exerciseCount) {
    fail('Manifest active exercise count does not match the frozen release.');
  }
  if (manifest.counts?.equipmentTypes !== EXPECTED.equipmentCount) {
    fail('Manifest equipment count does not match the frozen release.');
  }
  if (manifest.counts?.aliasRecords !== EXPECTED.aliasCount) {
    fail('Manifest alias count does not match the frozen release.');
  }
  if (manifest.counts?.migrationRows !== EXPECTED.migrationCount) {
    fail('Manifest migration-row count does not match the frozen release.');
  }

  assertUnique(exercises, 'exerciseId', 'exerciseCatalog.json');
  assertUnique(exercises, 'exerciseName', 'exerciseCatalog.json');
  assertUnique(equipment, 'equipmentId', 'equipmentCatalog.json');
  assertUnique(aliases, 'aliasId', 'exerciseAliases.json');

  const equipmentIds = new Set(equipment.map(row => row.equipmentId));
  const exerciseIds = new Set(exercises.map(row => row.exerciseId));
  const allowedCategories = new Set([
    'Strength',
    'Conditioning',
    'Warm-Up',
    'Mobility',
    'Stretch',
    'Prehab',
    'Recovery',
  ]);

  for (const exercise of exercises) {
    const requiredKeys = [
      'exerciseId',
      'exerciseName',
      'exerciseCategory',
      'movementPattern',
      'exercisePurpose',
      'unilateral',
      'requiredEquipmentIds',
      'active',
      'catalogVersion',
    ];

    for (const key of requiredKeys) {
      if (!(key in exercise)) {
        fail(`${exercise.exerciseId} is missing required field ${key}.`);
      }
    }

    if (!allowedCategories.has(exercise.exerciseCategory)) {
      fail(`${exercise.exerciseId} has invalid category ${exercise.exerciseCategory}.`);
    }
    if (!Array.isArray(exercise.requiredEquipmentIds)) {
      fail(`${exercise.exerciseId}.requiredEquipmentIds must be an array.`);
    }
    for (const equipmentId of exercise.requiredEquipmentIds) {
      if (!equipmentIds.has(equipmentId)) {
        fail(`${exercise.exerciseId} references unknown equipment ID ${equipmentId}.`);
      }
    }
    if (exercise.active !== true || exercise.catalogVersion !== '1.1') {
      fail(`${exercise.exerciseId} is not an active Catalog v1.1 record.`);
    }
    if ('exerciseTier' in exercise || 'equipment' in exercise) {
      fail(`${exercise.exerciseId} contains a removed legacy field.`);
    }
  }

  const autoResolveTargets = new Map();
  for (const alias of aliases) {
    if (!exerciseIds.has(alias.targetExerciseId)) {
      fail(`${alias.aliasId} targets unknown exercise ${alias.targetExerciseId}.`);
    }
    if (alias.catalogVersion !== '1.1') {
      fail(`${alias.aliasId} has unexpected catalogVersion.`);
    }

    if (alias.autoResolve === true) {
      const normalized = alias.normalizedAlias;
      const prior = autoResolveTargets.get(normalized);
      if (prior && prior !== alias.targetExerciseId) {
        fail(
          `Conflicting auto-resolving alias ${normalized}: ${prior} vs ${alias.targetExerciseId}.`
        );
      }
      autoResolveTargets.set(normalized, alias.targetExerciseId);
    }
  }

  return { exercises, equipment, aliases, manifest };
}

function stableValue(value) {
  if (Array.isArray(value)) {
    return value.map(stableValue);
  }
  if (value && typeof value === 'object') {
    if (typeof value.toDate === 'function') {
      return value.toDate().toISOString();
    }
    const result = {};
    for (const key of Object.keys(value).sort()) {
      if (key === 'createdAt' || key === 'updatedAt' || key === 'releasedAt') {
        continue;
      }
      result[key] = stableValue(value[key]);
    }
    return result;
  }
  return value;
}

function equivalent(existing, desired) {
  return JSON.stringify(stableValue(existing)) === JSON.stringify(stableValue(desired));
}

function runtimeAlias(alias) {
  const result = {
    aliasId: alias.aliasId,
    aliasText: alias.aliasText,
    normalizedAlias: alias.normalizedAlias,
    aliasType: alias.aliasType,
    targetExerciseId: alias.targetExerciseId,
    targetCanonicalName: alias.targetCanonicalName,
    autoResolve: alias.autoResolve,
    active: alias.active,
    catalogVersion: alias.catalogVersion,
    notes: alias.notes || '',
  };

  if (typeof alias.source === 'string' && alias.source.trim() !== '') {
    result.source = alias.source;
  }

  return result;
}

async function loadCollection(collectionRef) {
  const snapshot = await collectionRef.get();
  const map = new Map();
  for (const doc of snapshot.docs) {
    map.set(doc.id, doc.data());
  }
  return map;
}

function planCollection(existing, desired, idField) {
  const create = [];
  const update = [];
  const unchanged = [];

  for (const record of desired) {
    const id = record[idField];
    const current = existing.get(id);
    if (!current) create.push(id);
    else if (equivalent(current, record)) unchanged.push(id);
    else update.push(id);
  }

  const desiredIds = new Set(desired.map(record => record[idField]));
  const stale = [...existing.keys()].filter(id => !desiredIds.has(id)).sort();

  return { create, update, unchanged, stale };
}

function jsonSafe(value) {
  if (Array.isArray(value)) return value.map(jsonSafe);
  if (value && typeof value === 'object') {
    if (typeof value.toDate === 'function') {
      return value.toDate().toISOString();
    }
    if (value.constructor && value.constructor.name === 'DocumentReference') {
      return value.path;
    }
    const result = {};
    for (const [key, child] of Object.entries(value)) {
      result[key] = jsonSafe(child);
    }
    return result;
  }
  return value;
}

function writeJson(fullPath, value) {
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, `${JSON.stringify(jsonSafe(value), null, 2)}\n`);
}

function timestampSlug() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const artifacts = validateArtifacts();

  console.log('=== CATALOG V1.1 LOCAL VALIDATION PASSED ===');
  console.log(`Exercises:        ${artifacts.exercises.length}`);
  console.log(`Equipment types:  ${artifacts.equipment.length}`);
  console.log(`Alias records:    ${artifacts.aliases.length}`);
  console.log(`Release checksum: ${artifacts.manifest.releaseChecksum}`);
  console.log('Equipment remains source-controlled; no equipment collection will be written.');

  if (args.validateOnly) {
    console.log('Mode: validate-only');
    console.log('No Firebase connection was attempted.');
    return;
  }

  if (!args.userId) {
    fail('Missing required --user-id=<FIREBASE_UID>.');
  }
  if (!args.projectId) {
    fail('Missing required --project-id=<GOOGLE_CLOUD_PROJECT_ID>.');
  }

  let adminApp;
  let adminFirestore;
  try {
    adminApp = require('firebase-admin/app');
    adminFirestore = require('firebase-admin/firestore');
  } catch (error) {
    fail(
      'firebase-admin could not be loaded. Run with NODE_PATH="$PWD/functions/node_modules".'
    );
  }

  const { applicationDefault, getApps, initializeApp } = adminApp;
  const { FieldValue, getFirestore } = adminFirestore;

  if (getApps().length === 0) {
    initializeApp({
      credential: applicationDefault(),
      projectId: args.projectId,
    });
  }

  const db = getFirestore();
  const userRef = db.collection('users').doc(args.userId);
  const exercisesRef = userRef.collection('exercises');
  const aliasesRef = userRef.collection('exerciseAliases');
  const catalogStateRef = userRef.collection('catalogState').doc('canonical');
  const trainingLocationsRef = userRef.collection('trainingLocations');

  console.log();
  console.log('=== FIRESTORE PREFLIGHT ===');
  console.log(`Project: ${args.projectId}`);
  console.log(`User:    ${args.userId}`);
  console.log(`Mode:    ${args.apply ? 'APPLY' : 'DRY-RUN (READ ONLY)'}`);
  console.log(`Clean cutover: ${args.cleanCutover ? 'YES' : 'NO'}`);

  const [
    existingExercises,
    existingAliases,
    catalogStateSnapshot,
    trainingLocations,
    workoutsSnapshot,
    readinessSnapshot,
    workoutImportsSnapshot,
  ] = await Promise.all([
    loadCollection(exercisesRef),
    loadCollection(aliasesRef),
    catalogStateRef.get(),
    loadCollection(trainingLocationsRef),
    userRef.collection('workouts').get(),
    userRef.collection('readiness').get(),
    userRef.collection('workoutImports').get(),
  ]);

  const desiredAliases = artifacts.aliases.map(runtimeAlias);
  const exercisePlan = planCollection(
    existingExercises,
    artifacts.exercises,
    'exerciseId'
  );
  const aliasPlan = planCollection(
    existingAliases,
    desiredAliases,
    'aliasId'
  );

  const desiredCatalogState = {
    exerciseCatalogVersion: artifacts.manifest.exerciseCatalogVersion,
    equipmentCatalogVersion: artifacts.manifest.equipmentCatalogVersion,
    aliasCatalogVersion: artifacts.manifest.aliasCatalogVersion,
    migrationId: EXPECTED.migrationId,
    releaseChecksum: artifacts.manifest.releaseChecksum,
    activeExerciseCount: artifacts.exercises.length,
    equipmentCount: artifacts.equipment.length,
    aliasRecordCount: desiredAliases.length,
    releasedBy: 'catalog migration script',
    rollbackAvailable: true,
  };

  const catalogStateExisting = catalogStateSnapshot.exists
    ? catalogStateSnapshot.data()
    : null;
  const catalogStateAction = !catalogStateExisting
    ? 'create'
    : equivalent(catalogStateExisting, desiredCatalogState)
      ? 'unchanged'
      : 'update';

  const report = {
    generatedAt: new Date().toISOString(),
    mode: args.apply ? 'apply' : 'dry-run',
    cleanCutover: args.cleanCutover,
    projectId: args.projectId,
    userId: args.userId,
    release: {
      catalogVersion: EXPECTED.catalogVersion,
      migrationId: EXPECTED.migrationId,
      releaseChecksum: EXPECTED.releaseChecksum,
      expectedCounts: {
        exercises: EXPECTED.exerciseCount,
        equipment: EXPECTED.equipmentCount,
        aliases: EXPECTED.aliasCount,
      },
    },
    currentState: {
      exercises: existingExercises.size,
      aliases: existingAliases.size,
      trainingLocations: trainingLocations.size,
      workouts: workoutsSnapshot.size,
      readiness: readinessSnapshot.size,
      workoutImports: workoutImportsSnapshot.size,
      catalogStateExists: catalogStateSnapshot.exists,
    },
    plan: {
      exercises: Object.fromEntries(
        Object.entries(exercisePlan).map(([key, value]) => [key, value.length])
      ),
      aliases: Object.fromEntries(
        Object.entries(aliasPlan).map(([key, value]) => [key, value.length])
      ),
      catalogState: catalogStateAction,
      equipmentWrites: 0,
      trainingLocationWrites: 0,
      workoutWrites: 0,
      readinessWrites: 0,
      workoutImportWrites: 0,
    },
    staleDocumentIds: {
      exercises: exercisePlan.stale,
      aliases: aliasPlan.stale,
    },
  };

  const reportPath = path.join(
    REPO,
    'catalog/reports/v1.1',
    `catalog-migration-${args.apply ? 'apply' : 'dry-run'}-${timestampSlug()}.json`
  );
  writeJson(reportPath, report);

  console.log();
  console.log('=== MIGRATION PLAN ===');
  console.log(
    `Exercises: create ${exercisePlan.create.length}, update ${exercisePlan.update.length}, unchanged ${exercisePlan.unchanged.length}, stale ${exercisePlan.stale.length}`
  );
  console.log(
    `Aliases:   create ${aliasPlan.create.length}, update ${aliasPlan.update.length}, unchanged ${aliasPlan.unchanged.length}, stale ${aliasPlan.stale.length}`
  );
  console.log(`Catalog state: ${catalogStateAction}`);
  console.log(`Report: ${reportPath}`);

  if (!args.apply) {
    console.log();
    console.log('DRY-RUN COMPLETE: zero writes were issued.');
    return;
  }

  const backupDir = path.join(
    REPO,
    'catalog/backups/v1.1',
    timestampSlug()
  );

  writeJson(path.join(backupDir, 'exercises.json'), Object.fromEntries(existingExercises));
  writeJson(path.join(backupDir, 'exerciseAliases.json'), Object.fromEntries(existingAliases));
  writeJson(
    path.join(backupDir, 'catalogState.json'),
    catalogStateExisting || null
  );
  writeJson(
    path.join(backupDir, 'trainingLocations.json'),
    Object.fromEntries(trainingLocations)
  );
  writeJson(path.join(backupDir, 'collectionCounts.json'), {
    exercises: existingExercises.size,
    exerciseAliases: existingAliases.size,
    trainingLocations: trainingLocations.size,
    workouts: workoutsSnapshot.size,
    readiness: readinessSnapshot.size,
    workoutImports: workoutImportsSnapshot.size,
  });

  console.log();
  console.log(`Backup written before Firestore changes: ${backupDir}`);

  const writer = db.bulkWriter();
  let writeCount = 0;
  let deleteCount = 0;

  writer.onWriteError(error => {
    console.error(
      `BulkWriter failure on ${error.documentRef.path}, attempt ${error.failedAttempts}:`,
      error.message
    );
    return error.failedAttempts < 3;
  });

  for (const exercise of artifacts.exercises) {
    const current = existingExercises.get(exercise.exerciseId);
    if (!current || !equivalent(current, exercise)) {
      writer.set(exercisesRef.doc(exercise.exerciseId), exercise, { merge: false });
      writeCount++;
    }
  }

  for (const alias of desiredAliases) {
    const current = existingAliases.get(alias.aliasId);
    if (!current || !equivalent(current, alias)) {
      const payload = {
        ...alias,
        createdAt:
          current?.createdAt || FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };
      writer.set(aliasesRef.doc(alias.aliasId), payload, { merge: false });
      writeCount++;
    }
  }

  writer.set(
    catalogStateRef,
    {
      ...desiredCatalogState,
      releasedAt: FieldValue.serverTimestamp(),
    },
    { merge: false }
  );
  writeCount++;

  if (args.cleanCutover) {
    for (const id of exercisePlan.stale) {
      writer.delete(exercisesRef.doc(id));
      deleteCount++;
    }
    for (const id of aliasPlan.stale) {
      writer.delete(aliasesRef.doc(id));
      deleteCount++;
    }
  }

  await writer.close();

  console.log();
  console.log('=== APPLY COMPLETE ===');
  console.log(`Upserts issued: ${writeCount}`);
  console.log(`Deletes issued: ${deleteCount}`);
  console.log('Workouts modified: 0');
  console.log('Readiness modified: 0');
  console.log('Training locations modified: 0');
  console.log('Workout imports modified: 0');
  console.log('Run the separate verification tool before deployment or GPT updates.');
}

main().catch(error => {
  console.error('CATALOG MIGRATION FAILED');
  console.error(error);
  process.exit(1);
});
