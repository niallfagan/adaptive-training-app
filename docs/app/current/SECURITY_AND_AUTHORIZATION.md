# Security and authorization

**Status: Current — Normative**

Firebase Authentication and Firestore rules protect browser access. The coaching API uses a bearer API key compared server-side and a Secret Manager `AUTHORIZED_USER_UID`; Actions cannot nominate a user. Admin SDK access is therefore constrained by route code and configured identity, not client rules.

Secrets belong in Secret Manager or ignored local files, never documentation, commits, logs, URLs, or GPT knowledge. `.env.example` must contain placeholders only. Personal data should be minimized in public/error output. Negative tests should cover missing/invalid auth, UID isolation, forbidden status changes, stale plan versions, malformed/canonical mismatches, idempotency conflicts, unknown fields, and method errors.

The revoked credential formerly present in root deployment documentation is deliberately not retained.
