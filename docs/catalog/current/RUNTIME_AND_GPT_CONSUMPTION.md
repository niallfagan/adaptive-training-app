# Runtime and GPT consumption

**Status: Current — Reference**

The app reads current canonical identities and presentation labels. GPT Actions expose catalog status plus bounded exercise-library page and ID retrieval; the library endpoint caps `limit` and ID lists at 50. Static GPT knowledge explains durable rules but cannot replace live reads.

Before create or revise, the GPT selects a location from live context, checks candidates against location equipment/load capabilities, and refreshes final canonical records. The backend validates exact exercise ID/name pairs and write payloads, then snapshots selected location/equipment context. It does **not** load every exercise’s `requiredEquipmentIds` to enforce complete feasibility.

Runtime exercises and alternatives are user-scoped under `users/{uid}`. Catalog status and manifests report release state; neither substitutes for deployed-data verification.
