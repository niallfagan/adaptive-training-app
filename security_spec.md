# Security Specification - Adaptive Training App

This document outlines the zero-trust security configuration, data invariants, and negative test suite ("The Dirty Dozen") for the Adaptive Training App's Firestore database, conforming to the Senior Security Architect standards.

## 1. Core Data Invariants

1. **Strict Singular-Email Authority**: Only `njfagan@gmail.com` with a verified email is permitted any reading, listing, creation, modification, or deletion operations. No other accounts (even if authenticated) may access any document.
2. **Path Ownership Invariant**: A user's resource (e.g. `/users/{userId}/...`) can only be modified if the `userId` in the path matches the authenticated user's `request.auth.uid`.
3. **Temporal Invariant**: Creation timestamps (`createdAt`) and update timestamps (`updatedAt`) must always match `request.time`. They are immutable after creation.
4. **ID Character Integrity**: All custom-written document IDs must match `^[a-zA-Z0-9_\-]+$` and be limited to a maximum of 128 characters to prevent injection.
5. **Exact Shape Validation**: Schema validation must enforce that fields have valid types, numeric ranges, and strictly conform to specified key structures.

---

## 2. The "Dirty Dozen" Adversarial Payloads

The following payloads represent malicious or invalid database writes that **must** be rejected by Firestore Security Rules.

### Payload 1: Identity Spoofing on User Document
* **Description**: Attacker tries to create a profile under another user's UID path.
* **Path**: `/users/fagan-uid`
* **Auth**: `userId: hacker-uid`, `email: "hacker@gmail.com"`, `email_verified: true`
* **Payload**:
  ```json
  {
    "userId": "fagan-uid",
    "email": "njfagan@gmail.com",
    "displayName": "Spoofed Profile",
    "schemaVersion": "3.0",
    "createdAt": "request.time",
    "updatedAt": "request.time"
  }
  ```
* **Expected**: `PERMISSION_DENIED` (auth.uid != path userId)

### Payload 2: Email Spoofing Attack
* **Description**: Unverified or unauthorized Google account tries to register as `njfagan@gmail.com`.
* **Path**: `/users/hacker-uid`
* **Auth**: `userId: hacker-uid`, `email: "njfagan@gmail.com"`, `email_verified: false`
* **Payload**:
  ```json
  {
    "userId": "hacker-uid",
    "email": "njfagan@gmail.com",
    "displayName": "Impostor",
    "schemaVersion": "3.0",
    "createdAt": "request.time",
    "updatedAt": "request.time"
  }
  ```
* **Expected**: `PERMISSION_DENIED` (email_verified must be true)

### Payload 3: Unauthorized Account Access
* **Description**: Sibling Google account (authenticated and verified, but not the authorized user) tries to register their profile.
* **Path**: `/users/other-uid`
* **Auth**: `userId: other-uid`, `email: "other@gmail.com"`, `email_verified: true`
* **Payload**:
  ```json
  {
    "userId": "other-uid",
    "email": "other@gmail.com",
    "displayName": "Other Lifter",
    "schemaVersion": "3.0",
    "createdAt": "request.time",
    "updatedAt": "request.time"
  }
  ```
* **Expected**: `PERMISSION_DENIED` (email != 'njfagan@gmail.com')

### Payload 4: Unauthenticated Read/Write
* **Description**: An anonymous client tries to read a user profile.
* **Path**: `/users/fagan-uid`
* **Auth**: `null` (unauthenticated)
* **Expected**: `PERMISSION_DENIED`

### Payload 5: Sibling Cross-Write
* **Description**: Authorized user tries to write an exercise into another user's subcollection.
* **Path**: `/users/other-uid/exercises/EX101`
* **Auth**: `userId: fagan-uid`, `email: "njfagan@gmail.com"`, `email_verified: true`
* **Payload**:
  ```json
  {
    "exerciseId": "EX101",
    "exerciseName": "Injected Curl",
    "active": true
  }
  ```
* **Expected**: `PERMISSION_DENIED` (path variables require fagan-uid)

### Payload 6: Ghost Field Injection (Privilege Escalation)
* **Description**: Authorized user tries to insert an unapproved `isAdmin` field during profile initialization.
* **Path**: `/users/fagan-uid`
* **Auth**: `userId: fagan-uid`, `email: "njfagan@gmail.com"`, `email_verified: true`
* **Payload**:
  ```json
  {
    "userId": "fagan-uid",
    "email": "njfagan@gmail.com",
    "displayName": "Nick Fagan",
    "schemaVersion": "3.0",
    "createdAt": "request.time",
    "updatedAt": "request.time",
    "isAdmin": true
  }
  ```
* **Expected**: `PERMISSION_DENIED` (Strict schema key size or structure mismatch)

### Payload 7: ID Poisoning (Denial of Wallet / Buffer Overflow)
* **Description**: Authorized user attempts to create a document with an extremely large malicious string ID.
* **Path**: `/users/fagan-uid/exercises/EX-VERY-LONG-MALICIOUS-JUNK-STRING-REPEATED-X1000...`
* **Auth**: `userId: fagan-uid`, `email: "njfagan@gmail.com"`, `email_verified: true`
* **Payload**:
  ```json
  {
    "exerciseId": "EX-VERY-LONG...",
    "exerciseName": "Poison Lift",
    "active": true
  }
  ```
* **Expected**: `PERMISSION_DENIED` (ID size check or pattern matches failed)

### Payload 8: Mutating Immutable Profile Fields
* **Description**: Authorized user attempts to update their profile to alter their original `createdAt` timestamp.
* **Path**: `/users/fagan-uid`
* **Auth**: `userId: fagan-uid`, `email: "njfagan@gmail.com"`, `email_verified: true`
* **Payload**: (Update changing `createdAt` to a month ago)
* **Expected**: `PERMISSION_DENIED` (createdAt cannot be modified)

### Payload 9: Readiness Score Value Poisoning
* **Description**: Authorized user attempts to submit a readiness survey with an out-of-bounds scale score (e.g. 15 on a 1-5 scale).
* **Path**: `/users/fagan-uid/readiness/R001`
* **Auth**: `userId: fagan-uid`, `email: "njfagan@gmail.com"`, `email_verified: true`
* **Payload**:
  ```json
  {
    "readinessId": "R001",
    "date": "2026-06-30",
    "sleepQuality": 15,
    "soreness": 3,
    "energyLevel": 4,
    "mentalStress": 2,
    "score": 85,
    "createdAt": "request.time"
  }
  ```
* **Expected**: `PERMISSION_DENIED` (Value out of 1..5 range)

### Payload 10: Sibling Workout Exercise Injection
* **Description**: Authorized user tries to insert a workout exercise under another user's workout.
* **Path**: `/users/other-uid/workouts/W001/exercises/WE01`
* **Auth**: `userId: fagan-uid`, `email: "njfagan@gmail.com"`, `email_verified: true`
* **Payload**:
  ```json
  {
    "workoutExerciseId": "WE01",
    "exerciseId": "EX001",
    "exerciseName": "Bench Press",
    "orderIndex": 1
  }
  ```
* **Expected**: `PERMISSION_DENIED` (auth.uid != path owner)

### Payload 11: Invalid Workout Status Enum Injection
* **Description**: Authorized user attempts to save a workout with an invalid status like `"beastmode"`.
* **Path**: `/users/fagan-uid/workouts/W001`
* **Auth**: `userId: fagan-uid`, `email: "njfagan@gmail.com"`, `email_verified: true`
* **Payload**:
  ```json
  {
    "workoutId": "W001",
    "date": "2026-06-30",
    "status": "beastmode",
    "createdAt": "request.time",
    "updatedAt": "request.time"
  }
  ```
* **Expected**: `PERMISSION_DENIED` (Status must match enum)

### Payload 12: Client-Provided Spoofed Timestamps
* **Description**: Authorized user attempts to save a workout with a client-set future timestamp rather than `request.time`.
* **Path**: `/users/fagan-uid/workouts/W001`
* **Auth**: `userId: fagan-uid`, `email: "njfagan@gmail.com"`, `email_verified: true`
* **Payload**:
  ```json
  {
    "workoutId": "W001",
    "date": "2026-06-30",
    "status": "planned",
    "createdAt": "2027-12-31T00:00:00Z",
    "updatedAt": "2027-12-31T00:00:00Z"
  }
  ```
* **Expected**: `PERMISSION_DENIED` (createdAt / updatedAt must equal request.time)

---

## 3. Test Runner Design

While the full unit tests run in the Firebase emulator or testing suite, our security model guarantees that any client execution of the above "Dirty Dozen" payloads yields immediate local or server-side rejection, which we verify in our code base by catching Firestore write errors.
