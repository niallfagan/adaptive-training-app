# Frontend and UX

**Status: Current — Reference**

The React/Vite PWA is optimized for the product owner's readiness, workout execution, history, and location/settings workflow. This document separates implemented behavior from accepted direction and backlog.

## Implemented navigation and views

The application provides workout, readiness, exercises, history, locations, and settings experiences behind Firebase Authentication. Every authenticated width displays a persistent bottom navigation in the fixed order `More | Check In | Workout`; comfortably wide desktops retain the complementary sidebar as well. Check In opens `/readiness`, Workout opens `/today`, and More opens a left drawer whose exact destination order is Exercises, Locations, History, Settings.

Production service-worker updates activate automatically and claim open application clients. An online client therefore adopts a newly deployed Hosting bundle without depending on an application update prompt that the interface does not provide; activation may reload the page once so the displayed UI and verified Hosting build stay aligned.

The More drawer is modal to the application content: focus enters and remains in the drawer, background content is inert, Check In and Workout are unavailable, and close, Escape, More toggle, outside activation, destination selection, and browser Back dismiss it. Back dismisses the drawer before changing the underlying route, and ordinary dismissal restores focus to More. Active routes use assistive-technology semantics and a non-color-only visual treatment; More remains active for drawer destinations and identifies the current destination inside the drawer.

On a base-URL open, the application waits for the authenticated local-date workout query, then opens Workout when any Planned or In Progress workout exists; otherwise it opens Check In. Completed and Cancelled workouts are not actionable for this initial decision. Direct destinations and normal navigation remain available afterward, and navigation does not mutate workout state.

## Workout overview

Planned and in-progress workouts show workout identity, date/type, coach summary, warm-up, ordered exercise blocks, and cooldown. Warm-up is presented before session work and cooldown after it. Workout-level guidance remains read-only.

An explicitly marked test workout displays a prominent `TEST` indicator beside its workout identity so it cannot be mistaken for the genuine scheduled session.

Exercises use compact cards with expandable detail. Compact content emphasizes canonical name and prescription; expanded content exposes technique/session coaching, set rows, load/reps/RPE detail, and applicable actions. Straight exercises and grouped Superset/Circuit blocks use different rest presentation.

In the current Workout view only, each exercise name has a small, uncontained `↗` learn-more link that opens a safe external Google Images search for the displayed canonical exercise name plus `exercise`. Exact names of exercises in that workout are also recognized when they occur in its read-only warm-up or cooldown text. An explicit conservative allowlist covers other clearly recognizable auxiliary movements and obvious approved singular/plural wording, using the applicable `stretch`, `movement`, or `exercise` query suffix. Phrase boundaries prevent partial-word and ordinary-prose matches. These links do not change workout or set state, write backend data, embed images, or appear in History.

## Prescription display

- duration-based work suppresses irrelevant load/repetition text;
- positive numeric loads render with unit and semantic load type;
- `Per Hand` renders as `lb/hand` or `kg/hand` without calculating a combined total;
- standalone rest is labeled between sets;
- grouped work distinguishes transition between exercises, rest between rounds, and final post-block rest;
- zero transition may be rendered as moving directly between exercises.

## Execution and set recording

Starting a Planned workout changes the execution scope to In Progress. Users can record sets or mark them Skipped and edit actual values appropriate to the set. Actual RPE is editable in exercise detail. Set-recording controls are not duplicated for warm-up/cooldown text.

The Start control belongs with the workout opening context. Complete and Cancel belong after the workout content so session closure is deliberate. History renders stored completed/cancelled data without turning historical cards into active controls.

Schema-4 workouts use the structured runner defined in [structured workout protocols](STRUCTURED_WORKOUT_PROTOCOLS.md). Warm-up renders before the ordered blocks and cooldown after them in both Workout and History. Start Block immediately shows a strong green Work panel, the current position, the full current exercise prescription, and a natural countdown while a small nonblocking confirmation quietly reconciles with the authoritative attempt. Recovery uses an amber panel and explicit text. Manual families use `Record Round`, `Record Step`, or `Record Exercise` as the primary action; optional performance details, coaching, and the one note per exercise remain secondary. Cluster/RestPause retain detailed segment entry and clock-derived recovery without exposing set-note entry. Natural expiry uses `I did it!` and `It didn’t go as planned`; paused `I’m finished` immediately saves an early partial result. A resolved block may expose one compact optional block note. Stored historical set notes remain readable for compatibility but cannot be newly entered through the runner. Complete/Completed is reserved for an exercise, interwoven block, or workout, not subordinate units or sets. A resolved block shows `Completed` without changing the workout's `In Progress` status. Whole-workout finish preserves session RPE and notes, describes unfinished workout sections in athlete-facing language, changes the workout header to `Completed`, and provides an exact-detail `View in History` action. History uses athlete-facing labels instead of internal schema enums and does not reactivate timers.

This capability intentionally has no sound, audio, notification, haptic, lock-screen, background-alert, or background-execution behavior.

## Readiness and locations

Readiness captures the implemented scales, time, notes, and location. The protected `/locations` destination provides a direct, refresh-safe Locations context and reuses the same `TrainingLocationsSettings` component exposed by Settings; it does not duplicate persistence or validation behavior. Location settings use canonical equipment IDs while presenting owner-friendly labels and Location View grouping/order. Floor/wall access is implicit; unavailable/retired equipment IDs must not appear as selectable current records.

## User-facing errors

The UI must present actionable, non-secret errors for authentication failures, Firestore permission failures, validation details, unknown equipment IDs, import/revision conflicts, stale plan versions, and network/service failures. Raw credentials, stack traces, and internal identifiers are not user-facing guidance.

## Owner test-workout tools

Developer & Admin Tools includes an owner-only structured JSON loader with example loading, explicit validation status, a separate insertion action, and a persistent result containing the created workout ID. The Issue #9 acceptance fixture uses current canonical `EX0323` / `Jumping Jack` for its short automatic Block A so test operation does not imply loaded squatting; its remaining manual and set-protocol blocks retain their intended synthetic coverage. The loader preserves the validator's explicit schema discriminant: schema 3 retains the flat exercise/set importer, while schema 4 atomically inserts the workout plus nested blocks, exercises, fixed set-protocol sets, and import receipt. It assigns the test marker itself and initializes schema-4 workouts as Planned with no active protocol claim.

The cleanup view globally lists only explicitly marked test workouts. Individual deletion requires an intervening confirmation panel that identifies the workout and offers **Cancel** or **Yes, permanently delete**. Global deletion retains its preview of count, names, dates, and statuses, then offers **Cancel** or **Yes, delete all test workouts**. Cleanup traverses both flat schema-3 and nested schema-4 descendants, inventories schema-4 protocol-attempt counts, deletes owned sets, exercises, blocks, attempts, import receipts, and parents in bounded batches, and re-queries all owned records before parent deletion so residual attempts cannot be hidden by parent removal. It reports partial failures without claiming success. Production-isolated browser automation covers validation, schema-specific insertion, real block/set attempt creation, idempotency, conflict rejection, stored hierarchy, complete cleanup, and legacy schema-3 compatibility; it does not access production.

Test workouts are intentionally **not** excluded from history, coaching context, recommendations, progression calculations, or other training reads. The authorized actor must delete them through the strict-marker cleanup pathway after the bounded related acceptance cycle and verify cleanup before final owner acceptance or formal closeout.

## Implementation status distinctions

**Implemented, Hosting-deployed, and production-accepted:** persistent three-item bottom navigation, complementary wide-desktop sidebar, accessible More drawer, and direct Locations context.

**Implemented, Hosting-deployed, and production-accepted:** PR #35 introduced the Workout-only external Google Images learn-more links and was deployed to Hosting, and PR #36 corrected Warm-Up recognition for exact current-workout exercise names, the conservative auxiliary movements, and singular/plural thoracic-rotation wording. Owner production acceptance passed on 2026-07-30 and also confirmed exercise-title and Cooldown links, ordinary-prose and History exclusion, safe external navigation, and unchanged workout behavior and state. The production test workout was permanently deleted through the strict-marker cleanup UI; no test production data or pending Exercise Search deployment remains.

**Implemented and previously production-accepted:** readiness/location workflows, compact/expanded workout cards, start/log/complete/cancel lifecycle, history, warm-up/cooldown placement, explicit rest labels, per-hand display, set/RPE editing, and owner test-workout loading/cleanup supported by current components and formatters.

**Accepted but not necessarily exposed as a dedicated editor:** backend-owned snapshots/receipts, GPT plan fields, and stored compatibility fields. Their presence in types or Firestore is not proof of a direct control.

**Backlog:** multi-user navigation/roles, any unverified UX concept from historical specifications, and future persistent coaching/training-plan state. Historical screenshots or design prompts do not override current components.
