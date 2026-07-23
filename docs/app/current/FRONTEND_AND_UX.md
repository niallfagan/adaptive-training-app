# Frontend and UX

**Status: Current — Reference**

The React/Vite PWA is optimized for the product owner's readiness, workout execution, history, and location/settings workflow. This document separates implemented behavior from accepted direction and backlog.

## Implemented navigation and views

The application provides Today/workout, readiness, history, and settings/location experiences behind Firebase Authentication. On a base-URL open, it waits for the authenticated local-date workout query, then opens Today when any Planned or In Progress workout exists; otherwise it opens Readiness Check-In. Direct destinations and normal navigation remain available after that initial decision. Navigation preserves a focused private-app workflow rather than exposing administration or tenant selection.

## Workout overview

Planned and in-progress workouts show workout identity, date/type, coach summary, warm-up, ordered exercise blocks, and cooldown. Warm-up is presented before session work and cooldown after it. Workout-level guidance remains read-only.

Exercises use compact cards with expandable detail. Compact content emphasizes canonical name and prescription; expanded content exposes technique/session coaching, set rows, load/reps/RPE detail, and applicable actions. Straight exercises and grouped Superset/Circuit blocks use different rest presentation.

## Prescription display

- duration-based work suppresses irrelevant load/repetition text;
- positive numeric loads render with unit and semantic load type;
- `Per Hand` renders as `lb/hand` or `kg/hand` without calculating a combined total;
- standalone rest is labeled between sets;
- grouped work distinguishes transition between exercises, rest between rounds, and final post-block rest;
- zero transition may be rendered as moving directly between exercises.

## Execution and set completion

Starting a Planned workout changes the execution scope to In Progress. Users can mark sets Completed or Skipped and edit actual values appropriate to the set. Actual RPE is editable in exercise detail. Completion controls are not duplicated for warm-up/cooldown text.

The Start control belongs with the workout opening context. Complete and Cancel belong after the workout content so session closure is deliberate. History renders stored completed/cancelled data without turning historical cards into active controls.

## Readiness and locations

Readiness captures the implemented scales, time, notes, and location. Location settings use canonical equipment IDs while presenting owner-friendly labels and Location View grouping/order. Floor/wall access is implicit; unavailable/retired equipment IDs must not appear as selectable current records.

## User-facing errors

The UI must present actionable, non-secret errors for authentication failures, Firestore permission failures, validation details, unknown equipment IDs, import/revision conflicts, stale plan versions, and network/service failures. Raw credentials, stack traces, and internal identifiers are not user-facing guidance.

## Implementation status distinctions

**Implemented:** readiness/location workflows, compact/expanded workout cards, start/log/complete/cancel lifecycle, history, warm-up/cooldown placement, explicit rest labels, per-hand display, and set/RPE editing supported by current components and formatters.

**Accepted but not necessarily exposed as a dedicated editor:** backend-owned snapshots/receipts, GPT plan fields, and stored compatibility fields. Their presence in types or Firestore is not proof of a direct control.

**Backlog:** multi-user navigation/roles, any unverified UX concept from historical specifications, and future persistent coaching/training-plan state. Historical screenshots or design prompts do not override current components.
