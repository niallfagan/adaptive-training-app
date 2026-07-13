# Product specification

**Status: Current — Normative**

Strength AI supports daily readiness (sleep, stress, energy, leg freshness, soreness, prior ride load, time, notes, and location), configured training locations and equipment, and a workout lifecycle of Planned → In Progress → Completed or Cancelled. GPT Actions create and revise Planned strength workouts; revisions use plan versions and stop once a workout begins.

Workouts contain ordered Straight, Superset, or Circuit blocks, canonical exercise snapshots, targets, technique/session coaching, load and RPE, independent rest semantics, set logs, substitution facts, whole-session warm-up/cooldown text, and completion feedback. Start timestamps the session; set completion records editable actuals; completion captures session RPE and feedback; cancellation closes without representing the plan as completed. History retains snapshots so later catalog changes do not rewrite past sessions.

Current scope is one authorized user. Accepted payload fields that lack UI controls are not thereby implemented UX; see the frontend guide and backlog.
