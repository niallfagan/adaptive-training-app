# Niall Fagan's Adaptive Training Coach: Production Deployment Guide

This guide outlines the instructions and operational procedures for deploying the secure, read-only Cloud Functions v2 Coaching API and Firestore composite indexes to your live Firebase project (`adaptive-training-app-48892`).

---

## ⚠️ CRITICAL SECURITY WARNING: REVOKED KEY
The API key `sk_coaching_3f29a7c8e9b0d1e2f3a4b5c6d7e8f9a0` has been **permanently revoked, marked compromised, and is completely invalid**. 
* Never deploy this key.
* Never use this key in production or in your Custom GPT Action configurations.
* Ensure you generate a fresh, secure random key for your live setup.

---

## 1. Google Cloud Services Authorization & API Setup

Before executing deployment commands, ensure your Google Cloud project has billing enabled (Blaze plan) and authorize the following required services. Run these commands from your local CLI with owner/admin permissions:

```bash
# Log in to your Google Account
firebase login
gcloud auth login

# Set the active project to your production ID
firebase use adaptive-training-app-48892
gcloud config set project adaptive-training-app-48892

# Enable the required APIs and services for Cloud Functions v2 (built on Cloud Run)
gcloud services enable \
  cloudfunctions.googleapis.com \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com \
  logging.googleapis.com
```

---

## 2. Secrets & Environment Configuration

To preserve high security and adhere to strict access controls, production credentials must **never** be stored in environment files or committed to source control. Instead, they are managed securely using **GCP Secret Manager** via the Firebase Functions secrets engine.

### 2.1 Local Emulator Development (Transient & Local)
For local testing and emulator runs, create a `.secret.local` file inside the `/functions` directory:

```env
# /functions/.secret.local (LOCAL ONLY - Ignored by Git via /.gitignore .secret* rule)
COACH_API_KEY="local-disposable-test-key"
AUTHORIZED_USER_UID="user-123-uid"
```

### 2.2 Production Secret Manager Configuration (Required for Live Deployment)
To configure your live secrets securely, execute the following Firebase CLI commands. You will be prompted to paste your secure secret values:

```bash
# Set your cryptographically secure Coach API Key in GCP Secret Manager
firebase functions:secrets:set COACH_API_KEY

# Set your authorized user's Firebase Auth UID in GCP Secret Manager
firebase functions:secrets:set AUTHORIZED_USER_UID
```

> 💡 **Where to find your Firebase Auth UID:**
> 1. Open the [Firebase Console](https://console.firebase.google.com).
> 2. Navigate to **Build** > **Authentication** > **Users**.
> 3. Locate your authorized email account `njfagan@gmail.com`.
> 4. Copy the value under the **User UID** column and provide it to the `AUTHORIZED_USER_UID` prompt.

---

## 3. Firestore Indexes Deployment

The split read architecture utilizes simple, bounded queries for active workouts and completed workout history. To optimize query executions, deploy the required composite indexes:

1. Validate that `/firestore.indexes.json` contains:
   * `workoutStatus` ASC + `workoutDate` ASC
   * `workoutStatus` ASC + `workoutDate` DESC

2. Deploy the rules and composite indexes to your active project:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```

---

## 4. Cloud Function Compilation & Deployment

Compile your TypeScript functions source to standard Node-compatible ES modules and deploy the read-only Cloud Function. When deploying, the secrets are automatically bound using the Cloud Run environment integrations:

```bash
# Compile Cloud Functions source
npx -y tsc --project functions/tsconfig.json

# Deploy the coachingApi function only
firebase deploy --only functions:coachingApi
```

Once deployment completes, the Firebase CLI will output your live URL endpoint, which follows this standard naming format:
`https://coachingapi-898248463756.us-central1.run.app`

---

## 5. GPT Action Configuration

To connect your private Custom GPT (**Adaptive Training Coach**) to this secure backend:

1. Open your Custom GPT settings page in ChatGPT.
2. Add a new **Action** with the following details:
   * **Authentication**: Select **API Key**.
   * **Key Type**: Select **Bearer**.
   * **Value**: Input your secure `COACH_API_KEY` (which you generated and set using `firebase functions:secrets:set COACH_API_KEY`).
3. Import the OpenAPI specification from your workspace (`/coaching_api_spec.md` schema references or paste the JSON/YAML spec).

---

## 6. Firestore Billing & Telemetry Realities

### Query/Fetch Operations vs. Billable Document Reads
A single GraphQL/REST query or SDK call (e.g., `.get()` or `Promise.all()`) is counted as **one query operation**, but the billing is determined by the **number of matching documents returned**:

| Metric | GET /api/v1/coaching-context | GET /api/v1/exercise-library |
| :--- | :--- | :--- |
| **Typical Payload Size** | ~57.2 KB | ~42.3 KB |
| **Typical Token Usage** | ~20.9k tokens | ~15.5k tokens |
| **GCP SDK Fetch Operations** | ~78 operations | 2 operations |
| **Billable Firestore Reads** | **263 document reads** | **225 document reads** |

*   **Combined Total Reads per complete Coach session**: **488 billable document reads**
*   **Cost Estimate**: Under Firestore's free tier (50,000 free reads/day), you can perform over **100 complete coaching context fetches every single day completely free of charge**. Beyond the free tier, 488 reads cost approximately **$0.00003** (negligible).

---

## 7. Security Boundary & CORS Policy

*   **No permissive CORS middleware is present** in the functions router.
*   The endpoints are strictly intended for secure, server-to-server communication from OpenAI's Custom GPT servers.
*   **Bearer authentication is the sole security boundary**. Timing-safe token comparison is executed via constant-time comparison algorithms to completely eliminate side-channel timing analysis.

---

## 8. Safe Operations & Key Rotation

### 8.1 API Key Rotation
If you need to rotate your secret token:
1. Update your secret using Secret Manager: `firebase functions:secrets:set COACH_API_KEY`.
2. Re-deploy the function: `firebase deploy --only functions:coachingApi`.
3. Update the Action credential inside your ChatGPT Custom GPT settings.

### 8.2 Rollback Procedure
If a regression or issue is detected post-deployment, roll back immediately:
```bash
# Roll back to the previous stable release commit
git checkout <previous-commit-hash>
firebase deploy --only functions:coachingApi
```
Alternatively, select the previous active revision directly in the **Google Cloud Console** under the **Cloud Run** service dashboard.
