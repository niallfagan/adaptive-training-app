# Adaptive Training Coach: Backend API & Integration Specification

This document defines the system-to-system integration foundation and specifications for Niall Fagan's **Adaptive Training Coach** private Custom GPT Action. 

---

## 1. Architectural Overview

To support safe, intelligent, and context-aware coaching decisions, the Adaptive Training system integrates the frontend user experience with Niall's private Custom GPT via a secure Cloud Functions v2 read-only API:

```
┌───────────────────────────────┐
│  Private Custom GPT Coach     │
│  (Adaptive Training Coach)    │
└───────────────┬───────────────┘
                │
                │ HTTPS (GET /api/v1/coaching-context)
                │ Bearer Token Auth
                ▼
┌───────────────────────────────┐
│     Cloud Functions v2        │
│  - Express Routing Router     │
│  - API-Key Constant-Time Auth │
│  - Authorized UID Mapping     │
└───────────────┬───────────────┘
                │
                │ Server-Side reads (Admin SDK)
                ▼
┌───────────────────────────────┐
│       Cloud Firestore         │
│  - Bounded history queries    │
│  - Timezone-aware date maps   │
│  - Canonical Exercises        │
└───────────────────────────────┘
```

### Core Design Rules
1. **Durable Memory Principle**: The Custom GPT is stateless and must not be treated as a reliable storage of historical training states or parameters. The database serves as the absolute source of truth.
2. **Zero-Write Security Gate**: This API has zero write capability. It has no write paths, no creation methods, and operates entirely in a read-only context via the Admin SDK, strictly bypassing potential client injection.
3. **No Caller Selection**: The API does not accept query or body arguments requesting specific UIDs, emails, or user profiles. The validated credential strictly binds to a single configured server-side environment variable `AUTHORIZED_USER_UID`.

---

## 2. API Endpoint Specification

### GET `/api/v1/coaching-context`

Retrieves a bounded, timezone-accurate coaching snapshot for Niall Fagan, which includes active workouts, recent completed history, readiness check-in, resolved training-location equipment, and program state.

* **Method**: `GET`
* **Path**: `/api/v1/coaching-context`
* **Headers**:
  * `Authorization: Bearer <COACH_API_KEY>`

### 2.1 Success Response Schema (Version 1.1)

Returns a JSON object matching the `CoachingContextResponse` contract:

```json
{
  "schemaVersion": "1.1",
  "generatedAt": "2026-07-02T12:00:00.000Z",
  "integrationMode": "read-only",
  "dataCoverage": {
    "lookbackDays": 42,
    "completedWorkoutLimit": 50,
    "hasCurrentReadinessToday": true,
    "dedicatedCyclingData": "deferred",
    "ouraData": "deferred"
  },
  "readiness": {
    "latest": {
      "readinessId": "2026-07-02",
      "date": "2026-07-02",
      "sleepHours": 7.5,
      "stress": "Medium",
      "energy": "High",
      "legFreshness": "Neutral",
      "otherSoreness": "Mild",
      "rideLoadYesterday": "Hard",
      "timeAvailableMin": 60,
      "notes": "Felt good, solid sleep.",
      "trainingLocationId": "location-home",
      "trainingLocationNameSnapshot": "Home",
      "createdAt": "2026-07-02T06:00:00.000Z",
      "updatedAt": "2026-07-02T06:00:00.000Z"
    },
    "isCurrentForToday": true
  },
  "trainingLocation": {
    "selectionSource": "current_readiness",
    "locationId": "location-home",
    "name": "Home",
    "isActive": true,
    "equipmentIds": [
      "barbell",
      "weight_plates",
      "rack",
      "bench_adjustable",
      "dumbbells",
      "kettlebells",
      "cable_station",
      "landmine_attachment",
      "pullup_bar",
      "cycling_trainer"
    ],
    "loadCapabilities": {
      "dumbbells": {
        "minLb": 5,
        "maxLb": 100,
        "incrementLb": 5
      },
      "kettlebells": {
        "weightsKg": [8, 12, 16, 20, 24]
      },
      "weightPlates": {
        "maxTotalLoadLb": 500
      }
    }
  },
  "programState": {
    "stateId": "active",
    "currentTrainingPhase": "Accumulation (Strength)",
    "deloadNeeded": false,
    "currentCycleFocus": "Squat Volume & Aerobic Endurance",
    "currentFatigueLevel": "Moderate",
    "notes": "Middle of Mesocycle 2.",
    "updatedAt": "2026-07-01T20:00:00.000Z"
  },
  "coachingContext": null,
  "trainingPlanState": null,
  "activeWorkouts": [
    {
      "workoutId": "workout-planned-1",
      "workoutName": "Lower Body Push & Pull",
      "workoutDate": "2026-07-02",
      "workoutType": "Strength",
      "workoutStatus": "Planned",
      "startedAt": null,
      "completedAt": null,
      "readinessId": null,
      "sessionRPE": null,
      "howFeltPainIssues": "",
      "workoutNotes": "",
      "coachSummary": "Squat focus with complementary accessories.",
      "warmupPlan": "5 min dynamic mobility, 3 warm-up sets building to working load.",
      "cooldownPlan": "Static hamstring stretch and deep breathing.",
      "source": "Custom GPT",
      "schemaVersion": "1.0",
      "createdAt": "2026-07-01T15:00:00.000Z",
      "updatedAt": "2026-07-01T15:00:00.000Z",
      "exercises": [
        {
          "workoutExerciseId": "we-1",
          "exerciseId": "EX0001",
          "exerciseNameSnapshot": "Barbell Back Squat",
          "exerciseOrder": 1,
          "targetSets": 3,
          "targetReps": "5",
          "targetDurationSec": null,
          "recommendedRestSec": 180,
          "targetLoadValue": 225,
          "targetLoadUnit": "lb",
          "targetLoadType": "Barbell",
          "targetRPE": 8,
          "displayedTechniqueCue": "Keep chest high, brace core",
          "blockLabel": "A",
          "blockType": "Straight",
          "blockOrder": 1,
          "exerciseOrderInBlock": 1,
          "sets": [
            {
              "setId": "1",
              "setNumber": 1,
              "actualLoadValue": null,
              "actualLoadUnit": null,
              "actualLoadType": null,
              "actualReps": null,
              "actualDurationSec": null,
              "actualRPE": null,
              "completionStatus": "Pending",
              "substitutionNotes": "",
              "notes": ""
            }
          ]
        }
      ]
    }
  ],
  "recentWorkouts": [],
  "exerciseLibrary": [],
  "exerciseAlternatives": []
}
```

---

### 2.2 Training-location resolution

The top-level `trainingLocation` object is the authoritative equipment constraint for designing the current session.

Resolution order:

1. If the latest readiness record is for the user's current local date and contains `trainingLocationId`, that location is returned with `selectionSource: "current_readiness"`.
2. Otherwise, the active location referenced by `users/{uid}/settings/training.defaultTrainingLocationId` is returned with `selectionSource: "default_location"`.
3. If neither source resolves safely, the API returns `selectionSource: "none"`, null identity fields, an empty `equipmentIds` array, and `loadCapabilities: null`.

A stale readiness record never overrides the current default location. A location explicitly selected in today's readiness remains visible even if it was subsequently deactivated; in that case `isActive` is `false` so the coach can flag the inconsistency rather than silently substituting equipment.

The Custom GPT must not prescribe equipment absent from `equipmentIds`, and it must respect the dumbbell, kettlebell, and plate capacity values. Historical workouts retain and expose their own stored location snapshots separately.

---

## 3. Coaching Intelligence Architecture (Placeholders)

To maintain architectural foresight without overdesigning the immediate database, the response format reserves two stable placeholders designated for future derived training intelligence:

### 3.1 `CoachingContext` (Nullable Placeholder)
This structure is intended to aggregate a multi-week historical summary of Niall's metrics (typically lookbacks of 60 to 80 days). Sending fully expanded sets for 80 days creates excessive token consumption; instead, a backend pipeline will eventually summarize raw set logs into:
* **Modality Balance**: Balance score between strength volume (sets completed) and cycling load.
* **Consistency Score**: Percentage of planned workouts completed on schedule.
* **Progression Trends**: Deduced muscle/strength progress or plateaus (e.g., squat Estimated 1RM trends).
* **Pain / Restriction Flags**: Unresolved caution logs or ongoing pain zones needing dynamic adjustment.

### 3.2 `TrainingPlanState` (Nullable Placeholder)
This structure is designed to represent the durable adaptive microcycle plan, establishing clear boundaries on the coach's dynamic decisions:
* **Active Mesocycle**: Focus, length, and current week of the training block.
* **Next Session Intent**: Desired load progression, deload trigger targets, or training objective.
* **Current Restrictions**: Rigid joint-level restrictions (e.g., "No overhead barbell movements for 2 weeks").

---

## 4. Bounded Query & Performance Strategy

To manage cost, control database scan volume, and remain compatible with token limits inside Niall's Custom GPT:
1. **Active Workouts**: Fetched via two separate, simple queries on `workoutStatus` (`Planned` and `In Progress`), sorted by `workoutDate` ascending, and merged in-memory. This completely avoids composite index requirements while keeping the payload bounded.
2. **Recent Completed Workouts**: Completed status records are queried, ordered by `workoutDate` descending, limited to a hard maximum of **50 records**, and filtered in-memory with a **42-day lookback** window.
3. **Lazy N+1 Eager Parallelization**: Workout exercises and set logs are queried in parallel using `Promise.all` bounds. Because lookback results are capped at 50, maximum concurrent queries are bounded and safe.
4. **Timezone Freshness**: The user's timezone (read dynamically from their profile, defaulting to `America/Los_Angeles` or UTC-7) is used to calculate the exact current calendar date `YYYY-MM-DD` in their timezone. This ensures the readiness check-in is evaluated as fresh with absolute local accuracy.

---

## 5. Security & Error Specification

### 5.1 Bearer Authentication
The endpoint requires Bearer authentication. It validates the client key against the server secret using constant-time string comparison (`compareConstantTime`) to protect against timing analysis.

* **Headers checked**: `Authorization`
* **Token format**: `Bearer <secret>`
* **Mismatched keys or missing headers**: Returns `401 Unauthorized`
* **Configuration omission**: If `COACH_API_KEY` or `AUTHORIZED_USER_UID` is missing on the server, requests return `500 Internal Server Error` without exposing internal state.

### 5.2 Error Response Format
All errors return stable, machine-readable codes suitable for Custom GPT parsing:

```json
{
  "error": {
    "code": "UNAUTHENTICATED",
    "message": "Valid authentication is required."
  }
}
```

* **Standard Error Codes**:
  * `INVALID_REQUEST`: Malformed endpoint, query parameters, or payload structure.
  * `UNAUTHENTICATED`: Bearer token is missing, malformed, or incorrect.
  * `UNAUTHORIZED`: Requesting resources outside of authorized UID bounds.
  * `METHOD_NOT_ALLOWED`: Calling with non-GET requests (e.g., `POST`, `PUT`).
  * `INTERNAL_ERROR`: Internal server exception (stack traces and secrets are redacted).

---

## 6. Local Development & Emulator Integration

### 6.1 Configuring Local Secrets
Create a `.env` file inside the `/functions` directory:

```env
# /functions/.env
COACH_API_KEY=local-dev-coaching-secret-key
AUTHORIZED_USER_UID=test-local-fagan-uid
```

### 6.2 Running the Emulator
To boot the local functions and firestore emulator suite, run from the root directory:

```bash
# Start Firebase Emulator Suite
firebase emulators:start --only firestore,functions
```

### 6.3 Automated Tests
To run the automated suite testing authentication, authorization, timing-safe comparison, and safe timestamp serialization:

```bash
# Run API & serialization unit tests
npx tsx scripts/test-coaching-api.ts
```

---

## 7. Deployment & Operations

### 7.1 Required APIs
Before deploying, make sure the following Google Cloud services are enabled in your project console:
* Cloud Functions API
* Cloud Run API
* Cloud Build API
* Secret Manager API

### 7.2 Creating Secrets in Secret Manager
To avoid committing credentials to source control, configure the production secret key and authorized UID inside Google Cloud Secret Manager:

```bash
# Create the secret for the Coach API Key
gcloud secrets create COACH_API_KEY --replication-policy="automatic"
echo -n "your-super-secure-production-key" | gcloud secrets versions add COACH_API_KEY --data-file=-

# Create the secret for the Authorized User UID
gcloud secrets create AUTHORIZED_USER_UID --replication-policy="automatic"
echo -n "Niall_Fagan_Firestore_UID" | gcloud secrets versions add AUTHORIZED_USER_UID --data-file=-
```

### 7.3 Deploying the Cloud Function
Deploy the function using the standard Firebase CLI with conservative scaling limits:

```bash
# Deploy the coachingApi function only
firebase deploy --only functions:coachingApi
```

### 7.4 Rollback Procedure
If a defect is detected in production, rollback immediately to the previous stable release using:

```bash
# Rollback Cloud Run revision in Google Cloud Console or re-deploy last known stable commit
git checkout v11.5
firebase deploy --only functions:coachingApi
```

---

## 8. WorkoutImportPayload v1 Specifications

This section documents the stable, live `WorkoutImportPayload v1` payload schema used to import workouts generated by the Custom GPT Coach into the Adaptive Training database.

### 8.1 Schema Contract
```typescript
interface WorkoutImportPayload {
  importRequestId: string;      // Unique UUID for idempotency
  workoutName: string;          // Heading (e.g. "Lower Body Push")
  workoutDate: string;          // Scheduled date (YYYY-MM-DD)
  workoutType: 'Strength' | 'Bike' | 'Mobility' | 'Recovery' | 'Other';
  coachSummary: string;         // Required non-empty workout-level coaching summary
  warmupPlan: string;           // Required non-empty whole-session warm-up plan
  cooldownPlan: string;         // Required non-empty whole-session cooldown/recovery transition
  readinessId?: string | null;  // Linked date ID (YYYY-MM-DD) or null
  source: 'Custom GPT';
  blocks: WorkoutBlockImport[];
}

interface WorkoutBlockImport {
  blockLabel: string;           // "A", "B", "C"
  blockType: 'Straight' | 'Superset' | 'Circuit';
  exercises: ExerciseImport[];
}

interface ExerciseImport {
  exerciseId: string;           // Canonical ID (e.g., "EX0001")
  targetSets: number;           // Target sets count (e.g., 3)
  targetReps: string;           // Reps prescription (e.g. "5", "6-8", "30s")
  targetLoadValue: number;      // Numeric load
  targetLoadUnit: 'lb' | 'kg' | 'mixed';
  targetLoadType: string;       // Semantic load type. Use "Per Hand" for per-hand dumbbell/kettlebell prescriptions; UI renders 30 lb/hand.
  targetRPE: number | null;     // Target RPE (1-10 or null)
  displayedTechniqueCue: string;// Canonical tech cue to render
  sessionCoaching?: string;     // Exercise-specific session effort notes/tempo; not a workout-level warm-up/cooldown substitute
  recommendedRestSec?: number | null;       // Rest between sets of a standalone exercise
  restBetweenExercisesSec?: number | null;  // Transition between exercises inside a superset/circuit; omit/null for Straight blocks
  restBetweenRoundsSec?: number | null;     // Rest after one complete superset/circuit round; omit/null for Straight blocks
  restAfterExerciseSec?: number | null;     // Transition after the final set/round before the next exercise/block
}
```

### 8.2 Safe Importer Engine Behaviors
The importer implements robust validation, idempotency safeguards, and transactional safety:
1. **Idempotency Hashing**: Generates a cryptographic hash of the incoming payload body (excluding `importRequestId`). This hash is checked against stored imports under the same request.
2. **Deduplication States**:
   * **Already Imported**: If `importRequestId` is identical and the payload hash is identical, the importer skips processing and safely returns `Already imported` with the matched `workoutId`.
   * **Idempotency Conflict**: If the `importRequestId` matches an existing receipt but the payload hash is different, the transaction fails with an `Idempotency Conflict` and rolls back.
3. **Workout-Level Plan Constraints**: `coachSummary`, `warmupPlan`, and `cooldownPlan` are required non-empty strings for create and revision payloads. `warmupPlan` is a concise whole-session preparation sequence, including general movement and exercise-specific ramp-up guidance where appropriate. `cooldownPlan` is a brief, practical recovery transition. Exercise-level `sessionCoaching` does not replace either workout-level field.
4. **Rest Field Semantics**: Rest fields are independent prescriptions, not copied defaults. Use `recommendedRestSec` for rest between sets of a standalone exercise. Use `restBetweenExercisesSec` for transitions between exercises inside supersets/circuits. Use `restBetweenRoundsSec` after one complete superset/circuit round. Use `restAfterExerciseSec` only when there is a distinct transition after the final set/round before the next exercise/block; in multi-exercise blocks, positive values belong on the final exercise. Leave non-applicable fields null or omitted. Equal numbers are allowed only when deliberately prescribed and should still display if both fields are populated.
5. **Per-Hand Load Display**: Store per-hand prescriptions with `targetLoadValue`, `targetLoadUnit`, and `targetLoadType: "Per Hand"`; the app renders `30 lb/hand` or `20 kg/hand`. Do not calculate or store inferred total load as the primary prescription.
6. **Operation Count Limits**: Imposes a 4,096-character validation check on string prescriptions to safeguard Firestore against abuse and payload inflation.


### 8.3 Rest Field Examples

Straight block example:
```json
{
  "blockType": "Straight",
  "restBetweenExercisesSec": null,
  "restBetweenRoundsSec": null,
  "exercises": [
    {
      "recommendedRestSec": 90,
      "restAfterExerciseSec": 120
    }
  ]
}
```
UI meaning: rest 90 seconds between sets; after the final set, rest 120 seconds before the next exercise.

Superset example:
```json
{
  "blockType": "Superset",
  "restBetweenExercisesSec": 15,
  "restBetweenRoundsSec": 75,
  "exercises": [
    { "exerciseOrderInBlock": 1, "recommendedRestSec": null, "restAfterExerciseSec": null },
    { "exerciseOrderInBlock": 2, "recommendedRestSec": null, "restAfterExerciseSec": 120 }
  ]
}
```
UI meaning: transition 15 seconds between exercises, rest 75 seconds between rounds, then after the final round rest 120 seconds before the next block.

Circuit example:
```json
{
  "blockType": "Circuit",
  "restBetweenExercisesSec": 10,
  "restBetweenRoundsSec": 90,
  "exercises": [
    { "exerciseOrderInBlock": 1, "recommendedRestSec": null, "restAfterExerciseSec": null },
    { "exerciseOrderInBlock": 2, "recommendedRestSec": null, "restAfterExerciseSec": null },
    { "exerciseOrderInBlock": 3, "recommendedRestSec": null, "restAfterExerciseSec": 120 }
  ]
}
```
