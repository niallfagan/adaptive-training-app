import * as fs from 'fs';
import * as path from 'path';
import * as admin from 'firebase-admin';

// Initialize mock DB store
let mockDbStore: { [path: string]: any } = {};
let dbWriteCounter = 0;
let dbReadCounter = 0;

// Create Mock Firestore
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

    for (const filter of this.filters) {
      docs = docs.filter(d => {
        const val = d.data[filter.field];
        if (filter.op === '==') return val === filter.val;
        if (filter.op === '>=') return val >= filter.val;
        return true;
      });
    }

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

import { app, setTestDb } from '../functions/src/index';
import { Timestamp } from 'firebase-admin/firestore';
import * as http from 'http';

setTestDb(mockDb);

process.env.COACH_API_KEY = 'test-coaching-secret-key';
process.env.AUTHORIZED_USER_UID = 'user-123-uid';

const PORT = 4042;
let server: http.Server;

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

function makeRequest(method: string, path: string, headers: any = {}): Promise<{ status: number; body: string }> {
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
          body: data
        });
      });
    });
    req.on('error', (err) => { reject(err); });
    req.end();
  });
}

async function measurePayload() {
  await startTestServer();

  try {
    mockDbStore = {}; // Clean slate

    // 1. Seed user profile
    mockDbStore['users/user-123-uid'] = { timezone: 'America/Los_Angeles' };

    // 2. Seed active ProgramState
    mockDbStore['users/user-123-uid/programState/active'] = {
      stateId: 'active',
      currentTrainingPhase: 'Accumulation (Strength)',
      deloadNeeded: false,
      currentCycleFocus: 'Squat Volume & Aerobic Endurance',
      currentFatigueLevel: 'Moderate',
      notes: 'Middle of Mesocycle 2.',
      updatedAt: Timestamp.fromDate(new Date('2026-07-01T20:00:00Z'))
    };

    // 3. Seed latest readiness
    mockDbStore['users/user-123-uid/readiness/2026-07-02'] = {
      readinessId: '2026-07-02',
      date: '2026-07-02',
      sleepHours: 7.5,
      stress: 'Medium',
      energy: 'High',
      legFreshness: 'Neutral',
      otherSoreness: 'Mild',
      rideLoadYesterday: 'Hard',
      timeAvailableMin: 60,
      notes: 'Felt good, solid sleep.',
      trainingLocationId: 'location-home',
      trainingLocationNameSnapshot: 'Home',
      createdAt: Timestamp.fromDate(new Date('2026-07-02T06:00:00.000Z')),
      updatedAt: Timestamp.fromDate(new Date('2026-07-02T06:00:00.000Z'))
    };

    // 4. Seed representative training-location context.
    mockDbStore['users/user-123-uid/trainingLocations/location-home'] = {
      locationId: 'location-home',
      name: 'Home',
      isActive: true,
      equipmentIds: [
        'barbell', 'weight_plates', 'rack', 'bench_adjustable', 'dumbbells',
        'kettlebells', 'cable_station', 'landmine_attachment', 'pullup_bar',
        'resistance_bands', 'cycling_trainer'
      ],
      loadCapabilities: {
        dumbbells: { minLb: 5, maxLb: 100, incrementLb: 5 },
        kettlebells: { weightsKg: [8, 12, 16, 20, 24] },
        weightPlates: { maxTotalLoadLb: 500 }
      }
    };
    mockDbStore['users/user-123-uid/settings/training'] = {
      defaultTrainingLocationId: 'location-home'
    };

    // 5. Seed Active Workouts: 2 workouts (1 Planned, 1 In Progress)
    // Workout 1: Planned
    mockDbStore['users/user-123-uid/workouts/active-planned'] = {
      workoutId: 'active-planned',
      workoutName: 'Lower Body Push & Pull',
      workoutDate: '2026-07-02',
      workoutType: 'Strength',
      workoutStatus: 'Planned',
      warmupPlan: '5 min dynamic mobility, 3 warm-up sets building to working load.',
      cooldownPlan: 'Static hamstring stretch and deep breathing.',
      source: 'Custom GPT',
      schemaVersion: '1.0',
      createdAt: Timestamp.fromDate(new Date('2026-07-01T15:00:00.000Z')),
      updatedAt: Timestamp.fromDate(new Date('2026-07-01T15:00:00.000Z'))
    };

    // Seed 5 exercises for Workout 1
    for (let i = 1; i <= 5; i++) {
      const weId = `we-planned-${i}`;
      mockDbStore[`users/user-123-uid/workouts/active-planned/exercises/${weId}`] = {
        workoutExerciseId: weId,
        exerciseId: `EX000${i}`,
        exerciseNameSnapshot: `Exercise Name Snapshot ${i}`,
        exerciseOrder: i,
        targetSets: 3,
        targetReps: '5',
        recommendedRestSec: 180,
        targetLoadValue: 225,
        targetLoadUnit: 'lb',
        targetLoadType: 'Barbell',
        targetRPE: 8,
        displayedTechniqueCue: 'Keep chest high, brace core'
      };

      // Seed 3 sets for each exercise
      for (let s = 1; s <= 3; s++) {
        const setId = `set-${weId}-${s}`;
        mockDbStore[`users/user-123-uid/workouts/active-planned/exercises/${weId}/sets/${setId}`] = {
          setId: setId,
          setNumber: s,
          actualLoadValue: null,
          actualLoadUnit: null,
          actualLoadType: null,
          actualReps: null,
          actualDurationSec: null,
          actualRPE: null,
          completionStatus: 'Pending',
          substitutionNotes: '',
          notes: ''
        };
      }
    }

    // Workout 2: In Progress
    mockDbStore['users/user-123-uid/workouts/active-ip'] = {
      workoutId: 'active-ip',
      workoutName: 'Core & Upper Conditioning',
      workoutDate: '2026-07-01',
      workoutType: 'Strength',
      workoutStatus: 'In Progress',
      warmupPlan: '5 min light spin',
      cooldownPlan: 'Static chest stretches',
      source: 'Custom GPT',
      schemaVersion: '1.0',
      createdAt: Timestamp.fromDate(new Date('2026-07-01T10:00:00.000Z')),
      updatedAt: Timestamp.fromDate(new Date('2026-07-01T11:00:00.000Z'))
    };

    // Seed 5 exercises for Workout 2
    for (let i = 1; i <= 5; i++) {
      const weId = `we-ip-${i}`;
      mockDbStore[`users/user-123-uid/workouts/active-ip/exercises/${weId}`] = {
        workoutExerciseId: weId,
        exerciseId: `EX000${i + 5}`,
        exerciseNameSnapshot: `Upper Body Exercise ${i}`,
        exerciseOrder: i,
        targetSets: 3,
        targetReps: '8-10',
        recommendedRestSec: 90,
        targetLoadValue: 50,
        targetLoadUnit: 'lb',
        targetLoadType: 'Dumbbell',
        targetRPE: 7,
        displayedTechniqueCue: 'Controlled tempo'
      };

      for (let s = 1; s <= 3; s++) {
        const setId = `set-${weId}-${s}`;
        mockDbStore[`users/user-123-uid/workouts/active-ip/exercises/${weId}/sets/${setId}`] = {
          setId: setId,
          setNumber: s,
          completionStatus: 'Pending'
        };
      }
    }

    // 6. Seed Completed Workouts: 18 workouts in the 42-day lookback window (June-July 2026)
    // Each completed workout has 5 exercises with 3 completed sets.
    for (let w = 1; w <= 18; w++) {
      const wId = `completed-workout-${w}`;
      const dayOffset = w * 2; // Scheduled every 2 days
      const date = new Date('2026-07-02');
      date.setDate(date.getDate() - dayOffset);
      const dateStr = date.toISOString().split('T')[0];

      mockDbStore[`users/user-123-uid/workouts/${wId}`] = {
        workoutId: wId,
        workoutName: `Completed Session #${w}`,
        workoutDate: dateStr,
        workoutType: 'Strength',
        workoutStatus: 'Completed',
        sessionRPE: 7.5,
        howFeltPainIssues: 'No joint pain, felt strong',
        workoutNotes: 'Felt like a solid progression',
        warmupPlan: 'Quick dynamic mobilization',
        cooldownPlan: 'Foam rolling',
        source: 'Custom GPT',
        schemaVersion: '1.0',
        createdAt: Timestamp.fromDate(new Date(date)),
        updatedAt: Timestamp.fromDate(new Date(date))
      };

      // Seed 5 exercises for each completed workout
      for (let i = 1; i <= 5; i++) {
        const weId = `we-c-${w}-${i}`;
        mockDbStore[`users/user-123-uid/workouts/${wId}/exercises/${weId}`] = {
          workoutExerciseId: weId,
          exerciseId: `EX000${((w * i) % 200) + 1}`,
          exerciseNameSnapshot: `Completed Exercise ${i}`,
          exerciseOrder: i,
          targetSets: 3,
          targetReps: '8'
        };

        // Seed 3 completed sets
        for (let s = 1; s <= 3; s++) {
          const setId = `set-${weId}-${s}`;
          mockDbStore[`users/user-123-uid/workouts/${wId}/exercises/${weId}/sets/${setId}`] = {
            setId: setId,
            setNumber: s,
            actualLoadValue: 185,
            actualLoadUnit: 'lb',
            actualLoadType: 'Barbell',
            actualReps: 8,
            actualRPE: 8,
            completionStatus: 'Completed',
            substitutionNotes: '',
            notes: 'Felt crisp'
          };
        }
      }
    }

    // 7. Seed full active exercise library from Exercises_v7.csv
    const exercisesCsvPath = path.join(process.cwd(), 'Exercises_v7.csv');
    const csvContent = fs.readFileSync(exercisesCsvPath, 'utf8');
    const lines = csvContent.split('\n').filter(line => line.trim().length > 0);
    // Parse headers
    const headers = lines[0].split(',');
    let parsedCount = 0;

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',');
      if (cols.length > 1) {
        const exerciseId = cols[0].trim();
        const exerciseName = cols[1].trim();
        const active = true;

        if (exerciseId && exerciseName) {
          mockDbStore[`users/user-123-uid/exercises/${exerciseId}`] = {
            exerciseId,
            exerciseName,
            exerciseCategory: cols[3]?.trim() || '',
            equipment: cols[4]?.trim() || '',
            movementPattern: cols[5]?.trim() || '',
            unilateral: cols[6]?.trim() || '',
            techniqueCues: cols[8]?.trim() || '',
            active
          };
          parsedCount++;
        }
      }
    }

    // 8. Seed 20 representative alternatives in the alternatives collection
    for (let i = 1; i <= 20; i++) {
      const altId = `ALT${i.toString().padStart(4, '0')}`;
      const exId = `EX${i.toString().padStart(4, '0')}`;
      const altExId = `EX${(i + 1).toString().padStart(4, '0')}`;
      mockDbStore[`exerciseAlternatives/${altId}`] = {
        alternativeId: altId,
        exerciseId: exId,
        alternativeExerciseId: altExId,
        alternativeReason: 'Equipment limitation / joint comfort alternative',
        priority: 1,
        active: true
      };
    }

    dbReadCounter = 0; // Reset counter for actual request execution
    const res = await makeRequest('GET', '/api/v1/coaching-context', { 'Authorization': 'Bearer test-coaching-secret-key' });
    const byteSize = Buffer.byteLength(res.body, 'utf8');
    const data = JSON.parse(res.body);

    const resLib = await makeRequest('GET', '/api/v1/exercise-library', { 'Authorization': 'Bearer test-coaching-secret-key' });
    const libByteSize = Buffer.byteLength(resLib.body, 'utf8');
    const libData = JSON.parse(resLib.body);

    const activeWorkoutsCount = data.activeWorkouts.length;
    const completedWorkoutsCount = data.recentWorkouts.length;
    const totalWorkoutsCount = activeWorkoutsCount + completedWorkoutsCount;

    let totalWorkoutExercises = 0;
    let totalSetLogs = 0;
    
    for (const w of [...data.activeWorkouts, ...data.recentWorkouts]) {
      totalWorkoutExercises += (w.exercises || []).length;
      for (const ex of (w.exercises || [])) {
        totalSetLogs += (ex.sets || []).length;
      }
    }

    const exerciseLibraryCount = libData.exercises.length;
    const alternativesCount = libData.exerciseAlternatives.length;

    // Estimate token count based on typical tiktoken/CL100k or Llama-3 metrics
    // A standard thumb rule for compressed structured JSON is 1 token per 2.6 to 3 characters,
    // let's use 2.8 characters/token.
    // Calculate actual billable Firestore document reads
    let billableReadsContext = 1; // User profile document fetch
    if (data.readiness && data.readiness.latest) billableReadsContext += 1;
    if (data.trainingLocation && data.trainingLocation.locationId) billableReadsContext += 1;
    if (data.programState) billableReadsContext += 1;
    
    billableReadsContext += data.activeWorkouts.length;
    for (const w of data.activeWorkouts) {
      billableReadsContext += (w.exercises || []).length;
      for (const ex of (w.exercises || [])) {
        billableReadsContext += (ex.sets || []).length;
      }
    }

    billableReadsContext += data.recentWorkouts.length;
    for (const w of data.recentWorkouts) {
      billableReadsContext += (w.exercises || []).length;
      for (const ex of (w.exercises || [])) {
        billableReadsContext += (ex.sets || []).length;
      }
    }

    const billableReadsLib = libData.exercises.length + libData.exerciseAlternatives.length;
    const combinedBillableReads = billableReadsContext + billableReadsLib;

    const estimatedTokensContext = Math.ceil(byteSize / 2.8);
    const estimatedTokensLib = Math.ceil(libByteSize / 2.8);

    console.log('MEASUREMENT RESULTS FOR SPLIT REPRESENTATIVE PAYLOADS:');
    console.log('--------------------------------------------------');
    console.log(`- Exercises in Library (Real CSV):  ${exerciseLibraryCount}`);
    console.log(`- Exercise Alternatives:            ${alternativesCount}`);
    console.log(`- Active Workouts (Planned/IP):     ${activeWorkoutsCount}`);
    console.log(`- Completed Workouts (42d limit):   ${completedWorkoutsCount}`);
    console.log(`- Total Workouts Returned:          ${totalWorkoutsCount}`);
    console.log(`- Total WorkoutExercises Mapped:    ${totalWorkoutExercises}`);
    console.log(`- Total SetLogs Mapped:             ${totalSetLogs}`);
    console.log('--------------------------------------------------');
    console.log('GET /api/v1/coaching-context:');
    console.log(`- Serialized JSON Byte Size:        ${byteSize} bytes (${(byteSize / 1024).toFixed(2)} KB)`);
    console.log(`- Approximate Token Count:          ~${estimatedTokensContext} tokens (estimate 2.8 chars/token)`);
    console.log(`- Billable Firestore Doc Reads:     ${billableReadsContext} reads (profile + readiness + training location + program state + workouts/exercises/sets docs)`);
    console.log('--------------------------------------------------');
    console.log('GET /api/v1/exercise-library:');
    console.log(`- Serialized JSON Byte Size:        ${libByteSize} bytes (${(libByteSize / 1024).toFixed(2)} KB)`);
    console.log(`- Approximate Token Count:          ~${estimatedTokensLib} tokens (estimate 2.8 chars/token)`);
    console.log(`- Billable Firestore Doc Reads:     ${billableReadsLib} reads (all active exercises and alternatives docs)`);
    console.log('--------------------------------------------------');
    console.log(`- Combined Total Serialized Size:   ${byteSize + libByteSize} bytes (${((byteSize + libByteSize) / 1024).toFixed(2)} KB)`);
    console.log(`- Combined Approximate Tokens:      ~${estimatedTokensContext + estimatedTokensLib} tokens`);
    console.log(`- Mock Firestore Query Operations:  ${dbReadCounter} SDK query/fetch operations`);
    console.log(`- Combined Billable Document Reads: ${combinedBillableReads} billable document reads`);
    console.log('--------------------------------------------------');

  } catch (error) {
    console.error('Error during measurement run:', error);
  } finally {
    await stopTestServer();
  }
}

measurePayload();
