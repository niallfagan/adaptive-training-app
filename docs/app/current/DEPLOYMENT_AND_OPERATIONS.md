# Deployment and operations

**Status: Current — Reference**

Prerequisites are approved access, Node/npm, Firebase CLI, Google Cloud access when needed, the correct project selection, and reviewed secrets. Validate locally with `npm ci`, `npm run lint`, `npm run build`, then build Functions from `functions/`.

Deploy only an explicitly authorized boundary: Hosting, Functions, Firestore rules, or indexes. Configure `COACH_API_KEY` and `AUTHORIZED_USER_UID` in Secret Manager; never paste them into files. Verify authentication failures, coaching context, bounded catalog reads, create/revise behavior, UI smoke tests, logs, and unchanged unrelated data.

Rollback uses the prior reviewed release/commit and the platform's previous revision where appropriate. Rotate the API key by setting a new secret, redeploying the Function, updating the GPT Action credential, verifying, then retiring the old value. Niall should receive one safe command group at a time with expected output and a stop point.
