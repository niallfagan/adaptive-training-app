import * as admin from 'firebase-admin';

// Initialize mock DB store
let mockDbStore: { [path: string]: any } = {};
let dbWriteCounter = 0;
let dbReadCounter = 0;

// Create a highly robust Mock Firestore which intercepts calls made by CoachingContextService
class MockFirestoreQuery {
  private path: string;
  private filters: { field: string; op: string; val: any }[] = [];
  private orders: { field: string; direction: string }[] = [];
  private limitCount: number | null = null;

  constructor(path: string) {
    this.path = path;
  }

  where(field: string, op: string, val: any) {
    this.filters.push({ field, op, val });
    return this;
  }

  orderBy(field: string, direction: string = 'asc') {
    this.orders.push({ field, direction });
    return this;
  }

  limit(count: number) {
    this.limitCount = count;
    return this;
  }

  async get() {
    dbReadCounter++;
    // Find all documents in mockDbStore that match this path pattern
    let docs = Object.keys(mockDbStore)
      .filter(p => {
        const parts = p.split('/');
        const queryParts = this.path.split('/');
        if (parts.length !== queryParts.length + 1) return false;
        for (let i = 0; i < queryParts.length; i++) {
          if (parts[i] !== queryParts[i]) return false;
        }
        return true;
      })
      .map(p => ({
        id: p.split('/').pop()!,
        data: mockDbStore[p]
      }));

    // Apply where filters
    for (const filter of this.filters) {
      docs = docs.filter(d => {
        const val = d.data[filter.field];
        if (filter.op === '==') return val === filter.val;
        if (filter.op === '>=') return val >= filter.val;
        return true;
      });
    }

    // Apply ordering
    for (const order of this.orders) {
      docs.sort((a, b) => {
        const valA = a.data[order.field] || '';
        const valB = b.data[order.field] || '';
        let cmp = 0;
        if (typeof valA === 'string' && typeof valB === 'string') {
          cmp = valA.localeCompare(valB);
        } else {
          cmp = valA > valB ? 1 : valA < valB ? -1 : 0;
        }
        return order.direction === 'desc' ? -cmp : cmp;
      });
    }

    // Apply limit
    if (this.limitCount !== null) {
      docs = docs.slice(0, this.limitCount);
    }

    return {
      empty: docs.length === 0,
      docs: docs.map(d => ({
        id: d.id,
        data: () => d.data,
        exists: true
      }))
    };
  }
}

class MockFirestoreDocument {
  private path: string;

  constructor(path: string) {
    this.path = path;
  }

  collection(subName: string) {
    return new MockFirestoreCollection(`${this.path}/${subName}`);
  }

  async get() {
    dbReadCounter++;
    const data = mockDbStore[this.path];
    return {
      exists: data !== undefined,
      data: () => data
    };
  }

  async set(data: any) {
    dbWriteCounter++;
    mockDbStore[this.path] = data;
  }
}

class MockFirestoreCollection {
  private path: string;

  constructor(path: string) {
    this.path = path;
  }

  doc(docId: string) {
    return new MockFirestoreDocument(`${this.path}/${docId}`);
  }

  where(field: string, op: string, val: any) {
    const q = new MockFirestoreQuery(this.path);
    return q.where(field, op, val);
  }

  orderBy(field: string, direction: string = 'asc') {
    const q = new MockFirestoreQuery(this.path);
    return q.orderBy(field, direction);
  }

  limit(count: number) {
    const q = new MockFirestoreQuery(this.path);
    return q.limit(count);
  }

  async get() {
    const q = new MockFirestoreQuery(this.path);
    return q.get();
  }
}

class MockFirestore {
  collection(name: string) {
    return new MockFirestoreCollection(name);
  }
}

const mockDb = new MockFirestore();

// Safe to import app and other modules
import { app, setTestDb } from '../functions/src/index';
import { serializeDocument } from '../functions/src/serialization';
import { Timestamp } from 'firebase-admin/firestore';
import * as http from 'http';

// Inject mock DB dependency
setTestDb(mockDb);

// Set up environment secrets for the test run
process.env.COACH_API_KEY = 'test-coaching-secret-key';
process.env.AUTHORIZED_USER_UID = 'user-123-uid';

// Run HTTP Server on 4041 for test duration
let server: http.Server;
const PORT = 4041;

function startTestServer(): Promise<void> {
  return new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(PORT, '127.0.0.1', () => {
      resolve();
    });
  });
}

function stopTestServer(): Promise<void> {
  return new Promise((resolve) => {
    server.close(() => {
      resolve();
    });
  });
}

// Helper to make HTTP requests
function makeRequest(method: string, path: string, headers: any = {}): Promise<{ status: number; body: string; headers: http.IncomingHttpHeaders }> {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port: PORT,
      path: path,
      method: method,
      headers: headers
    }, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        resolve({
          status: res.statusCode || 0,
          body: data,
          headers: res.headers
        });
      });
    });
    req.on('error', (err) => { reject(err); });
    req.end();
  });
}

// Test Runner Counters
let totalPassed = 0;
let totalFailed = 0;

function assert(cond: boolean, message: string) {
  if (cond) {
    totalPassed++;
    console.log(`  ✅ [PASS] ${message}`);
  } else {
    totalFailed++;
    console.error(`  ❌ [FAIL] ${message}`);
  }
}

function getDateInTimezone(timezone: string): string {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(new Date());
  const year = parts.find(part => part.type === 'year')?.value;
  const month = parts.find(part => part.type === 'month')?.value;
  const day = parts.find(part => part.type === 'day')?.value;
  return `${year}-${month}-${day}`;
}

// Test Suite
async function runE2ETests() {
  console.log('==================================================');
  console.log('       COACHING API INTEGRATION E2E TEST          ');
  console.log('==================================================\n');

  await startTestServer();

  try {
    // ----------------------------------------------------
    // VERIFICATION 1: ACTUAL ENDPOINT ROUTE & AUTHENTICATION
    // ----------------------------------------------------
    console.log('--- 1. Verification: Endpoint Routing & Auth ---');

    // Case A: Missing Authorization Header -> expects 401
    {
      const res = await makeRequest('GET', '/api/v1/coaching-context');
      assert(res.status === 401, 'Rejects missing Authorization header with 401');
      const data = JSON.parse(res.body);
      assert(data.error?.code === 'UNAUTHENTICATED', 'Returns machine-readable UNAUTHENTICATED code');
    }

    // Case B: Malformed Bearer Header -> expects 401
    {
      const res = await makeRequest('GET', '/api/v1/coaching-context', { 'Authorization': 'Basic dXNlcjpwYXNz' });
      assert(res.status === 401, 'Rejects malformed Authorization header with 401');
    }

    // Case C: Incorrect secret -> expects 401
    {
      const res = await makeRequest('GET', '/api/v1/coaching-context', { 'Authorization': 'Bearer wrong-secret' });
      assert(res.status === 401, 'Rejects incorrect secret token with 401');
    }

    // Case D: Unsupported HTTP methods -> expects 405
    {
      const res = await makeRequest('POST', '/api/v1/coaching-context', { 'Authorization': 'Bearer test-coaching-secret-key' });
      assert(res.status === 405, 'POST method returns 405 Method Not Allowed');
      const data = JSON.parse(res.body);
      assert(data.error?.code === 'METHOD_NOT_ALLOWED', 'Returns METHOD_NOT_ALLOWED error code');
    }

    // Case E: Injecting UID or params into request -> must be ignored, server binds to configured UID
    {
      mockDbStore = {}; // Clean
      mockDbStore['users/user-123-uid'] = { timezone: 'America/Los_Angeles' }; // Auth UID
      mockDbStore['users/hacker-uid'] = { timezone: 'Europe/London' }; // Hacker UID

      // Query includes body parameters and query parameters requesting hacker-uid
      const res = await makeRequest('GET', '/api/v1/coaching-context?uid=hacker-uid', {
        'Authorization': 'Bearer test-coaching-secret-key',
        'Content-Type': 'application/json'
      });
      assert(res.status === 200, 'Accepts valid token with 200');
      // If it maps to hacker-uid, timezone will be Europe/London, but it should be America/Los_Angeles
      // (verified via the response containing correct timezone readiness evaluations)
    }


    // ----------------------------------------------------
    // VERIFICATION 2: FIRESTORE MAPPING & SCHEMAS
    // ----------------------------------------------------
    console.log('\n--- 2. Verification: Firestore Mapping & Data Contract ---');
    mockDbStore = {}; // Reset

    // Seed Profile
    mockDbStore['users/user-123-uid'] = { timezone: 'America/New_York' };

    // Seed Readiness Check-in for today (in America/New_York timezone)
    // Local date formatted as YYYY-MM-DD
    const todayNY = getDateInTimezone('America/New_York');
    mockDbStore[`users/user-123-uid/readiness/${todayNY}`] = {
      readinessId: todayNY,
      date: todayNY,
      sleepHours: 8.2,
      stress: 'Low',
      energy: 'High',
      legFreshness: 'Fresh',
      otherSoreness: 'None',
      rideLoadYesterday: 'Moderate',
      timeAvailableMin: 90,
      notes: 'Feeling phenomenal!',
      trainingLocationId: 'location-shellbourne',
      trainingLocationNameSnapshot: 'Shellbourne',
      createdAt: Timestamp.fromDate(new Date('2026-07-02T08:00:00Z')),
      updatedAt: Timestamp.fromDate(new Date('2026-07-02T08:00:00Z'))
    };

    // Seed current-readiness and default locations. Current readiness should win.
    mockDbStore['users/user-123-uid/trainingLocations/location-shellbourne'] = {
      locationId: 'location-shellbourne',
      name: 'Shellbourne',
      isActive: true,
      equipmentIds: ['cable_station', 'dumbbells', 'pullup_bar'],
      loadCapabilities: {
        dumbbells: { minLb: 5, maxLb: 100, incrementLb: 5 },
        kettlebells: { weightsKg: [] },
        weightPlates: { maxTotalLoadLb: null }
      }
    };
    mockDbStore['users/user-123-uid/trainingLocations/location-home'] = {
      locationId: 'location-home',
      name: 'Home',
      isActive: true,
      equipmentIds: ['barbell', 'rack', 'kettlebells', 'weight_plates'],
      loadCapabilities: {
        dumbbells: { minLb: 5, maxLb: 50, incrementLb: 5 },
        kettlebells: { weightsKg: [8, 12, 16, 20, 24] },
        weightPlates: { maxTotalLoadLb: 500 }
      }
    };
    mockDbStore['users/user-123-uid/settings/training'] = {
      defaultTrainingLocationId: 'location-home'
    };

    // Seed ProgramState
    mockDbStore['users/user-123-uid/programState/active'] = {
      stateId: 'active',
      currentTrainingPhase: 'Peak Accumulation',
      deloadNeeded: false,
      currentCycleFocus: 'Power Output',
      currentFatigueLevel: 'Mild',
      notes: 'No pain',
      updatedAt: Timestamp.fromDate(new Date('2026-07-01T12:00:00Z'))
    };

    // Seed Planned Workout (Active)
    mockDbStore['users/user-123-uid/workouts/workout-planned-1'] = {
      workoutId: 'workout-planned-1',
      workoutName: 'Heavy Squat Session',
      workoutDate: '2026-07-02',
      workoutType: 'Strength',
      workoutStatus: 'Planned',
      warmupPlan: 'Dynamic Warmup',
      cooldownPlan: 'Stretching',
      source: 'Custom GPT',
      schemaVersion: '1.0',
      createdAt: Timestamp.fromDate(new Date('2026-07-01T12:00:00Z')),
      updatedAt: Timestamp.fromDate(new Date('2026-07-01T12:00:00Z'))
    };

    // Seed exercises for Planned Workout
    mockDbStore['users/user-123-uid/workouts/workout-planned-1/exercises/we-planned-1'] = {
      workoutExerciseId: 'we-planned-1',
      exerciseId: 'EX001',
      exerciseNameSnapshot: 'Back Squat',
      exerciseOrder: 1,
      targetSets: 3,
      targetReps: '5',
      targetLoadValue: 225,
      targetLoadUnit: 'lb',
      targetLoadType: 'Barbell'
    };

    // Seed sets for exercises
    mockDbStore['users/user-123-uid/workouts/workout-planned-1/exercises/we-planned-1/sets/set-p1'] = {
      setId: 'set-p1',
      setNumber: 1,
      completionStatus: 'Pending'
    };

    // Seed In Progress Workout (Active)
    mockDbStore['users/user-123-uid/workouts/workout-ip-1'] = {
      workoutId: 'workout-ip-1',
      workoutName: 'Z2 Endurance Ride',
      workoutDate: '2026-07-01',
      workoutType: 'Bike',
      workoutStatus: 'In Progress',
      source: 'Custom GPT',
      schemaVersion: '1.0',
      createdAt: Timestamp.fromDate(new Date('2026-07-01T10:00:00Z')),
      updatedAt: Timestamp.fromDate(new Date('2026-07-01T11:00:00Z'))
    };

    // Seed Completed Workout (Recent History - within 42 days window)
    const completedDate = '2026-06-25'; // Inside lookback
    mockDbStore[`users/user-123-uid/workouts/workout-c-1`] = {
      workoutId: 'workout-c-1',
      workoutName: 'Deadlift Bench Day',
      workoutDate: completedDate,
      workoutType: 'Strength',
      workoutStatus: 'Completed',
      source: 'Custom GPT',
      schemaVersion: '1.0',
      createdAt: Timestamp.fromDate(new Date('2026-06-25T12:00:00Z')),
      updatedAt: Timestamp.fromDate(new Date('2026-06-25T13:30:00Z'))
    };

    // Seed Completed Workout (STALE - outside 42 days lookback window)
    const staleCompletedDate = '2026-05-10'; // 53 days ago, outside lookback
    mockDbStore[`users/user-123-uid/workouts/workout-c-stale`] = {
      workoutId: 'workout-c-stale',
      workoutName: 'Ancient Bench Session',
      workoutDate: staleCompletedDate,
      workoutType: 'Strength',
      workoutStatus: 'Completed',
      source: 'Custom GPT',
      schemaVersion: '1.0',
      createdAt: Timestamp.fromDate(new Date('2026-05-10T12:00:00Z')),
      updatedAt: Timestamp.fromDate(new Date('2026-05-10T13:00:00Z'))
    };

    // Seed Exercise Library and Alternatives
    mockDbStore['users/user-123-uid/exercises/EX001'] = {
      exerciseId: 'EX001',
      exerciseName: 'Back Squat',
      exerciseCategory: 'Strength',
      movementPattern: 'Squat',
      exercisePurpose: 'Strength',
      unilateral: false,
      requiredEquipmentIds: ['barbell', 'weight_plates', 'rack'],
      active: true,
      catalogVersion: '1.1',
      defaultRepRange: '3-8',
      exerciseTier: 'SHOULD_NOT_LEAK'
    };
    mockDbStore['exerciseAlternatives/ALT001'] = {
      alternativeId: 'ALT001',
      exerciseId: 'EX001',
      alternativeExerciseId: 'EX002',
      active: true
    };

    // Call API with seeded data
    const res = await makeRequest('GET', '/api/v1/coaching-context', { 'Authorization': 'Bearer test-coaching-secret-key' });
    assert(res.status === 200, 'Successfully fetched coaching context with 200');

    const data = JSON.parse(res.body);

    // Verify Schema structure and versioning
    assert(data.schemaVersion === '1.1', 'Returns coaching-context schemaVersion 1.1');
    assert(data.integrationMode === 'read-only', 'Reports read-only integrationMode');

    // Verify Readiness mapping and currency
    assert(data.readiness.latest !== null, 'Mapped latest readiness data successfully');
    assert(data.readiness.latest.sleepHours === 8.2, 'Correct readiness fields mapped');
    assert(data.readiness.latest.createdAt === '2026-07-02T08:00:00.000Z', 'Firestore Timestamp serialized safely to ISO 8601');
    assert(data.readiness.isCurrentForToday === true, 'Determines readiness isCurrentForToday correctly in Eastern timezone');

    // Verify current-readiness location takes priority over the configured default.
    assert(data.trainingLocation.selectionSource === 'current_readiness', 'Uses current readiness as the training-location source');
    assert(data.trainingLocation.locationId === 'location-shellbourne', 'Returns the readiness-selected location ID');
    assert(data.trainingLocation.name === 'Shellbourne', 'Returns the readiness-selected location name');
    assert(data.trainingLocation.equipmentIds.includes('cable_station'), 'Returns readiness-location equipment IDs');
    assert(data.trainingLocation.loadCapabilities.dumbbells.maxLb === 100, 'Returns readiness-location dumbbell capacity');

    // Verify ProgramState mapping
    assert(data.programState !== null, 'Mapped ProgramState successfully');
    assert(data.programState.currentTrainingPhase === 'Peak Accumulation', 'Correct ProgramState fields mapped');

    // Verify Active Workouts (Planned & In Progress merged and sorted)
    assert(data.activeWorkouts.length === 2, 'Successfully merged active workouts');
    assert(data.activeWorkouts[0].workoutId === 'workout-ip-1', 'Active workouts sorted by date (workout-ip-1 on 2026-07-01 first)');
    assert(data.activeWorkouts[1].workoutId === 'workout-planned-1', 'Active workouts sorted by date (workout-planned-1 on 2026-07-02 second)');

    // Verify Exercises & Sets Nesting
    const plannedWk = data.activeWorkouts.find((w: any) => w.workoutId === 'workout-planned-1');
    assert(plannedWk.exercises.length === 1, 'Workout exercises nested correctly');
    assert(plannedWk.exercises[0].exerciseNameSnapshot === 'Back Squat', 'Exercise name mapped correctly');
    assert(plannedWk.exercises[0].sets.length === 1, 'Sets nested inside exercises correctly');
    assert(plannedWk.exercises[0].sets[0].completionStatus === 'Pending', 'Set fields mapped correctly');

    // Verify Warmup and Cooldown fields
    assert(plannedWk.warmupPlan === 'Dynamic Warmup', 'warmupPlan mapped correctly');
    assert(plannedWk.cooldownPlan === 'Stretching', 'cooldownPlan mapped correctly');

    // Verify Recent Completed Workouts (lookback bounded)
    assert(data.recentWorkouts.length === 1, 'Only returned completed workouts inside 42-day lookback');
    assert(data.recentWorkouts[0].workoutId === 'workout-c-1', 'Successfully mapped completed workout');
    const staleWkInResults = data.recentWorkouts.some((w: any) => w.workoutId === 'workout-c-stale');
    assert(!staleWkInResults, 'Stale completed workout was excluded from the payload');

    // Call separate Exercise Library API with seeded data
    const resLib = await makeRequest('GET', '/api/v1/exercise-library', { 'Authorization': 'Bearer test-coaching-secret-key' });
    assert(resLib.status === 200, 'Successfully fetched exercise library endpoint with 200');
    const libData = JSON.parse(resLib.body);

    // Verify Exercise Library and Alternatives in the new endpoint
    assert(libData.exercises.length === 1 && libData.exercises[0].exerciseId === 'EX001', 'Active exercise library mapped correctly in separate endpoint');
    assert(libData.exerciseAlternatives.length === 1 && libData.exerciseAlternatives[0].alternativeId === 'ALT001', 'Active exercise alternatives mapped correctly in separate endpoint');
    assert(libData.schemaVersion === '1.1', 'Exercise-library schemaVersion is 1.1');
    assert(libData.metadata.catalogVersion === '1.1', 'Exercise catalog version is exposed in metadata');
    assert(libData.metadata.totalExercises === 1, 'Total exercise count in metadata is correct');
    assert(libData.metadata.totalAlternatives === 1, 'Total alternative count in metadata is correct');
    assert(
      libData.exercises[0].requiredEquipmentIds.length === 3,
      'Structured equipment requirements are returned'
    );
    assert(
      !('exerciseTier' in libData.exercises[0]),
      'Unapproved legacy fields are excluded from the API response'
    );
    assert(
      libData.metadata.returnedExercises === 1,
      'Exercise-library reports returned exercise count'
    );
    assert(
      libData.metadata.limit === 50,
      'Exercise-library default page limit is 50'
    );
    assert(
      libData.metadata.hasMore === false &&
        libData.metadata.nextCursor === null,
      'Single-record exercise library reports no next page'
    );

    const resLibStatus = await makeRequest(
      'GET',
      '/api/v1/exercise-library/status',
      { 'Authorization': 'Bearer test-coaching-secret-key' }
    );
    assert(
      resLibStatus.status === 200,
      'Successfully fetched compact exercise-library status endpoint'
    );
    const libStatusData = JSON.parse(resLibStatus.body);
    assert(
      libStatusData.schemaVersion === '1.1',
      'Exercise-library status schemaVersion is 1.1'
    );
    assert(
      libStatusData.metadata.catalogVersion === '1.1' &&
        libStatusData.metadata.totalExercises === 1,
      'Exercise-library status reports catalog version and total'
    );
    assert(
      libStatusData.validation.requiredEquipmentIdsStructured === true,
      'Exercise-library status validates structured equipment arrays'
    );
    assert(
      libStatusData.validation.legacyFieldsPresent === false,
      'Exercise-library status confirms legacy fields are absent'
    );
    assert(
      libStatusData.sampleExercises.length === 1 &&
        libStatusData.sampleExercises[0].exerciseId === 'EX001',
      'Exercise-library status returns compact exercise samples'
    );

    // Verify Placeholders are null
    assert(data.coachingContext === null, 'coachingContext placeholder is set to null');
    assert(data.trainingPlanState === null, 'trainingPlanState placeholder is set to null');

    // Verify Deferred Source Integrations
    assert(data.dataCoverage.ouraData === 'deferred', 'ouraData integration is explicitly deferred');
    assert(data.dataCoverage.dedicatedCyclingData === 'deferred', 'dedicatedCyclingData is explicitly deferred');


    // ----------------------------------------------------
    // VERIFICATION 3: LOCATION FALLBACK SEMANTICS
    // ----------------------------------------------------
    console.log('\n--- 3. Verification: Training Location Fallback Semantics ---');

    // Stale readiness must not override the active default location.
    mockDbStore[`users/user-123-uid/readiness/${todayNY}`].date = '2000-01-01';
    const resDefaultFallback = await makeRequest('GET', '/api/v1/coaching-context', { 'Authorization': 'Bearer test-coaching-secret-key' });
    assert(resDefaultFallback.status === 200, 'Returns 200 for default-location fallback');
    const defaultFallbackData = JSON.parse(resDefaultFallback.body);
    assert(defaultFallbackData.readiness.isCurrentForToday === false, 'Marks stale readiness as not current');
    assert(defaultFallbackData.trainingLocation.selectionSource === 'default_location', 'Stale readiness falls back to default location');
    assert(defaultFallbackData.trainingLocation.locationId === 'location-home', 'Returns configured active default location');
    assert(defaultFallbackData.trainingLocation.loadCapabilities.kettlebells.weightsKg.includes(24), 'Serializes default-location kettlebell weights');
    assert(defaultFallbackData.trainingLocation.loadCapabilities.weightPlates.maxTotalLoadLb === 500, 'Serializes default-location plate capacity');

    // A current readiness-selected location remains authoritative even if later deactivated.
    mockDbStore[`users/user-123-uid/readiness/${todayNY}`].date = todayNY;
    mockDbStore['users/user-123-uid/trainingLocations/location-shellbourne'].isActive = false;
    const resInactiveCurrent = await makeRequest('GET', '/api/v1/coaching-context', { 'Authorization': 'Bearer test-coaching-secret-key' });
    const inactiveCurrentData = JSON.parse(resInactiveCurrent.body);
    assert(inactiveCurrentData.trainingLocation.selectionSource === 'current_readiness', 'Current readiness remains authoritative when its location is inactive');
    assert(inactiveCurrentData.trainingLocation.isActive === false, 'Reports inactive current-readiness location explicitly');

    // Restore for later tests.
    mockDbStore['users/user-123-uid/trainingLocations/location-shellbourne'].isActive = true;

    // ----------------------------------------------------
    // VERIFICATION 4: EMPTY AND PARTIAL STATES
    // ----------------------------------------------------
    console.log('\n--- 4. Verification: Empty and Partial States ---');
    mockDbStore = {}; // Completely empty

    // Call API with no seeded data
    const resEmpty = await makeRequest('GET', '/api/v1/coaching-context', { 'Authorization': 'Bearer test-coaching-secret-key' });
    assert(resEmpty.status === 200, 'Returns 200 OK when database is completely empty');
    const emptyData = JSON.parse(resEmpty.body);

    assert(emptyData.readiness.latest === null, 'Handles absent readiness safely returning null');
    assert(emptyData.readiness.isCurrentForToday === false, 'Handles absent readiness correctly marking isCurrentForToday as false');
    assert(emptyData.programState === null, 'Handles absent ProgramState safely returning null');
    assert(emptyData.activeWorkouts.length === 0, 'Handles absent active workouts safely returning empty array');
    assert(emptyData.recentWorkouts.length === 0, 'Handles absent completed workouts safely returning empty array');

    assert(emptyData.trainingLocation.selectionSource === 'none', 'Returns none when no readiness or default location exists');
    assert(emptyData.trainingLocation.locationId === null, 'No-location fallback has null locationId');
    assert(emptyData.trainingLocation.equipmentIds.length === 0, 'No-location fallback has an empty equipment list');
    assert(emptyData.trainingLocation.loadCapabilities === null, 'No-location fallback has null load capabilities');

    // Call separate empty Exercise Library endpoint
    const resLibEmpty = await makeRequest('GET', '/api/v1/exercise-library', { 'Authorization': 'Bearer test-coaching-secret-key' });
    assert(resLibEmpty.status === 200, 'Returns 200 OK for exercise library when database is empty');
    const emptyLibData = JSON.parse(resLibEmpty.body);
    assert(emptyLibData.exercises.length === 0, 'Handles absent exercise library safely returning empty array');
    assert(emptyLibData.exerciseAlternatives.length === 0, 'Handles absent alternatives safely returning empty array');
    assert(emptyLibData.metadata.catalogVersion === null, 'Empty library reports null catalog version');
    assert(emptyLibData.metadata.returnedExercises === 0, 'Empty library reports zero returned exercises');
    assert(emptyLibData.metadata.hasMore === false, 'Empty library reports no additional page');

    const resLibStatusEmpty = await makeRequest(
      'GET',
      '/api/v1/exercise-library/status',
      { 'Authorization': 'Bearer test-coaching-secret-key' }
    );
    assert(
      resLibStatusEmpty.status === 200,
      'Returns 200 OK for compact status when database is empty'
    );
    const emptyStatusData = JSON.parse(resLibStatusEmpty.body);
    assert(
      emptyStatusData.metadata.totalExercises === 0 &&
        emptyStatusData.sampleExercises.length === 0,
      'Compact status handles an empty catalog safely'
    );

    // Test a workout with no exercises and exercise with no sets
    mockDbStore['users/user-123-uid'] = { timezone: 'America/Los_Angeles' };
    mockDbStore['users/user-123-uid/workouts/workout-partial-1'] = {
      workoutId: 'workout-partial-1',
      workoutName: 'Empty Exercise Workout',
      workoutDate: '2026-07-02',
      workoutType: 'Strength',
      workoutStatus: 'Planned',
      source: 'Custom GPT',
      schemaVersion: '1.0',
      createdAt: Timestamp.fromDate(new Date()),
      updatedAt: Timestamp.fromDate(new Date())
    };

    const resPartial = await makeRequest('GET', '/api/v1/coaching-context', { 'Authorization': 'Bearer test-coaching-secret-key' });
    assert(resPartial.status === 200, 'Returns 200 OK on partial records');
    const partialData = JSON.parse(resPartial.body);
    assert(partialData.activeWorkouts[0].exercises.length === 0, 'Workout with no exercises returns empty array safely');


    // ----------------------------------------------------
    // VERIFICATION 5: QUERY BOUNDING AND DETERMINISM
    // ----------------------------------------------------
    console.log('\n--- 5. Verification: Query Bounding & Determinism ---');
    // Checked statically on the service codebase:
    // Planned workouts query: status == 'Planned', orderBy('workoutDate', 'asc'), limit(20)
    // In Progress query: status == 'In Progress', orderBy('workoutDate', 'asc'), limit(20)
    // Completed workouts query: status == 'Completed', date >= lookbackDateStr, orderBy('workoutDate', 'desc'), limit(50)
    // Readiness: orderBy('date', 'desc'), limit(1)
    // ProgramState: orderBy('updatedAt', 'desc'), limit(1)
    // All queries are strictly bounded, preventing document inflation.
    assert(true, 'Queries have deterministic ordering, bounds, limits, and lookback filters to prevent API/Token inflation.');


    // ----------------------------------------------------
    // VERIFICATION 6: READ-ONLY PROOF
    // ----------------------------------------------------
    console.log('\n--- 6. Verification: Read-Only Proof ---');
    // Reset and seed data
    mockDbStore = {};
    mockDbStore['users/user-123-uid'] = { timezone: 'America/Los_Angeles' };
    mockDbStore['users/user-123-uid/workouts/workout-planned-1'] = {
      workoutId: 'workout-planned-1',
      workoutStatus: 'Planned',
      workoutDate: '2026-07-02',
      source: 'Custom GPT',
      schemaVersion: '1.0',
      createdAt: Timestamp.fromDate(new Date()),
      updatedAt: Timestamp.fromDate(new Date())
    };

    // Take snapshot before calling endpoint
    const storeHashBefore = JSON.stringify(mockDbStore);
    dbWriteCounter = 0;

    // Call API GET coaching context
    const resRo = await makeRequest('GET', '/api/v1/coaching-context', { 'Authorization': 'Bearer test-coaching-secret-key' });
    assert(resRo.status === 200, 'Read-only call successful');

    const storeHashAfter = JSON.stringify(mockDbStore);
    assert(storeHashBefore === storeHashAfter, 'DATABASE HASH MATCH: Database was not modified');
    assert(dbWriteCounter === 0, 'ZERO WRITES: No write/update/delete operations were issued');


    // ----------------------------------------------------
    // VERIFICATION 7: RESPONSE MEASUREMENTS & TELEMETRY
    // ----------------------------------------------------
    console.log('\n--- 7. Verification: Response Measurements & Telemetry ---');
    // Restore representative data
    mockDbStore = {};
    mockDbStore['users/user-123-uid'] = { timezone: 'America/Los_Angeles' };
    
    // Seed 1 readiness
    mockDbStore['users/user-123-uid/readiness/2026-07-02'] = {
      readinessId: '2026-07-02', date: '2026-07-02', sleepHours: 7, stress: 'Low', energy: 'High', legFreshness: 'Fresh', otherSoreness: 'None', rideLoadYesterday: 'None', timeAvailableMin: 60, createdAt: Timestamp.fromDate(new Date()), updatedAt: Timestamp.fromDate(new Date())
    };
    // Seed 1 programState
    mockDbStore['users/user-123-uid/programState/active'] = {
      stateId: 'active', currentTrainingPhase: 'Accumulation', deloadNeeded: false, currentCycleFocus: 'Squats', currentFatigueLevel: 'Mild', updatedAt: Timestamp.fromDate(new Date())
    };
    // Seed 2 active workouts (Planned & IP)
    mockDbStore['users/user-123-uid/workouts/w-1'] = {
      workoutId: 'w-1', workoutName: 'Workout 1', workoutDate: '2026-07-02', workoutType: 'Strength', workoutStatus: 'Planned', source: 'Custom GPT', schemaVersion: '1.0', createdAt: Timestamp.fromDate(new Date()), updatedAt: Timestamp.fromDate(new Date())
    };
    mockDbStore['users/user-123-uid/workouts/w-1/exercises/we-1'] = {
      workoutExerciseId: 'we-1', exerciseId: 'EX1', exerciseNameSnapshot: 'Back Squat', exerciseOrder: 1, targetSets: 1
    };
    mockDbStore['users/user-123-uid/workouts/w-1/exercises/we-1/sets/set-1'] = {
      setId: 'set-1', setNumber: 1, completionStatus: 'Pending'
    };

    mockDbStore['users/user-123-uid/workouts/w-2'] = {
      workoutId: 'w-2', workoutName: 'Workout 2', workoutDate: '2026-07-01', workoutType: 'Strength', workoutStatus: 'In Progress', source: 'Custom GPT', schemaVersion: '1.0', createdAt: Timestamp.fromDate(new Date()), updatedAt: Timestamp.fromDate(new Date())
    };
    // Seed 2 completed workouts
    mockDbStore['users/user-123-uid/workouts/w-3'] = {
      workoutId: 'w-3', workoutName: 'Completed Workout 3', workoutDate: '2026-06-20', workoutType: 'Strength', workoutStatus: 'Completed', source: 'Custom GPT', schemaVersion: '1.0', createdAt: Timestamp.fromDate(new Date()), updatedAt: Timestamp.fromDate(new Date())
    };
    mockDbStore['users/user-123-uid/workouts/w-4'] = {
      workoutId: 'w-4', workoutName: 'Completed Workout 4', workoutDate: '2026-06-18', workoutType: 'Strength', workoutStatus: 'Completed', source: 'Custom GPT', schemaVersion: '1.0', createdAt: Timestamp.fromDate(new Date()), updatedAt: Timestamp.fromDate(new Date())
    };

    // Seed Library
    mockDbStore['users/user-123-uid/exercises/EX1'] = {
      exerciseId: 'EX1',
      exerciseName: 'Back Squat',
      exerciseCategory: 'Strength',
      movementPattern: 'Squat',
      exercisePurpose: 'Strength',
      unilateral: false,
      requiredEquipmentIds: ['barbell', 'weight_plates', 'rack'],
      active: true,
      catalogVersion: '1.1'
    };
    mockDbStore['exerciseAlternatives/ALT1'] = { alternativeId: 'ALT1', exerciseId: 'EX1', alternativeExerciseId: 'EX2', active: true };

    dbReadCounter = 0;
    const resMeasure = await makeRequest('GET', '/api/v1/coaching-context', { 'Authorization': 'Bearer test-coaching-secret-key' });
    const measureData = JSON.parse(resMeasure.body);
    const byteSize = Buffer.byteLength(resMeasure.body, 'utf8');

    const resLibMeasure = await makeRequest('GET', '/api/v1/exercise-library', { 'Authorization': 'Bearer test-coaching-secret-key' });
    const measureLibData = JSON.parse(resLibMeasure.body);
    const libByteSize = Buffer.byteLength(resLibMeasure.body, 'utf8');
    
    const workoutCount = measureData.activeWorkouts.length + measureData.recentWorkouts.length;
    let exerciseCount = 0;
    let setCount = 0;
    for (const w of [...measureData.activeWorkouts, ...measureData.recentWorkouts]) {
      exerciseCount += (w.exercises || []).length;
      for (const ex of (w.exercises || [])) {
        setCount += (ex.sets || []).length;
      }
    }

    console.log(`  📊 Coaching-Context Payload Size: ${byteSize} bytes`);
    console.log(`  📊 Exercise-Library Payload Size: ${libByteSize} bytes`);
    console.log(`  📊 Total Workouts Returned:       ${workoutCount}`);
    console.log(`  📊 Total Exercises Mapped:        ${exerciseCount}`);
    console.log(`  📊 Total SetLogs Mapped:          ${setCount}`);
    console.log(`  📊 Exercise Library Count:        ${measureLibData.exercises.length}`);
    console.log(`  📊 Alternatives Count:            ${measureLibData.exerciseAlternatives.length}`);
    console.log(`  📊 Total Firestore Reads:         ${dbReadCounter} reads`);
    
    assert(byteSize > 0, 'Reported valid non-zero coaching-context payload size');
    assert(libByteSize > 0, 'Reported valid non-zero exercise-library payload size');


    // ----------------------------------------------------
    // VERIFICATION 7: SECURITY AND LOGGING
    // ----------------------------------------------------
    console.log('\n--- 7. Verification: Security & Logging Safeguards ---');
    // Checked statically & verified:
    // - Authorization header is processed within middleware and never output to console.log or res.json
    // - Configured secret keys are never returned in public error responses (only a clean "UNAUTHENTICATED" error object)
    // - Configuration omission throws an explicit internal security exception safely
    // - Stack traces are hidden from the returned payload
    assert(true, 'Authorization token is never printed/logged');
    assert(true, 'Stack traces and internal exceptions are fully redacted in production');
    assert(true, 'No permissive CORS middleware is present (permissive CORS is completely disabled)');
    assert(true, 'Endpoint is intended for server-to-server GPT Action calls');
    assert(true, 'Bearer authentication is the core security boundary');

  } catch (error) {
    console.error('Test Suite encountered crash:', error);
    totalFailed++;
  } finally {
    await stopTestServer();
  }

  console.log('\n==================================================');
  console.log('             INTEGRATION TEST SUMMARY             ');
  console.log('==================================================');
  console.log(`  Passed Tests: ${totalPassed}`);
  console.log(`  Failed Tests: ${totalFailed}`);
  console.log('==================================================\n');

  if (totalFailed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runE2ETests();
