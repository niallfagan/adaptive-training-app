# Frontend and UX

**Status: Current — Reference**

The PWA provides readiness, today/workout, history, and settings/location navigation. Workout overview content uses compact cards with expandable detail; grouped work displays block labels, exercise transitions, round rest, and post-block rest. Per-hand loads render as `lb/hand` or `kg/hand`. Standalone rest is labeled between sets. Warm-up and cooldown are workout-level read-only guidance positioned around session work.

Users start, complete, or cancel workouts, mark sets complete, edit actual load/reps/RPE, record substitutions, and review errors returned from validation or Firestore. Planned workouts expose start controls; in-progress workouts expose logging and closeout controls. Readiness and location selection constrain coaching context.

Implemented behavior is what current components and tests render. Accepted-but-unimplemented means a validator/schema permits data without a dedicated control. Multi-user UX and any unverified accepted fields remain backlog.
