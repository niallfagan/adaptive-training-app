# Structured Protocols UX Extension v0.8

*Timed and structured workout protocol behavior for Strength AI*

**Status: Accepted protocol UI direction updated through the Pause/Cancel model. This document is the primary functional design artifact for backend/schema/API review. The included HTML mockups are visual references only and should not be used to infer requirements that contradict this document.**

## 1. Purpose and current status

This extension captures the accepted UX and functional rules for timed and structured workout protocols such as EMOM, Tabata, timed circuits, intervals, chippers, ladders, complexes, clusters, and fixed rest-pause. It is intentionally separate from the main ordinary workout UI documents until the backend/functionality workstream returns any schema or implementation feedback.

- Use this document primarily for functionality, data model, validation, and state-transition implications.
- Do not merge this extension into the main workout UI documents yet.
- A future frontend UI workstream will align the app visually with the accepted ordinary workout and protocol mockups.
- Do not infer ordinary rest timers or new exercise identities from this design.
- The current accepted visual reference is the v0.8 protocol mockup set. Older mockups were exploratory and include rejected patterns.

## 2. Scope

- EMOM, E2MOM, E3MOM, and alternating or rotating intervals
- AMRAP
- configurable work/rest intervals
- Tabata and HIIT
- fixed-round and timed circuits
- for-time work with optional time cap
- ladders and pyramids
- chippers
- complexes and flows
- cluster sets
- basic fixed rest-pause sets

## 3. Non-goals and hard boundaries

- Do not model protocols as catalog exercises. “EMOM Kettlebell Swing” is canonical Kettlebell Swing inside a protocol block.
- Do not add automatic ordinary strength-training rest timers in this scope.
- Do not add Skip Rest, +15/+30 seconds, rest-timer presets, or standalone timers.
- Do not support more than one controlling protocol timer at a time.
- Do not depend on lock-screen, background, or guaranteed audible alerts.
- Do not add adaptive myo-rep logic. Basic rest-pause is fixed-prescription only.
- Do not require per-interval recording for normal timed protocols.
- Do not automatically mark a timed protocol complete when the timer expires.
- Do not keep Stop as a primary active-state control in the accepted v0.8 UI; active protocols now use Pause and Cancel.

## 4. Core ownership model

The central design rule remains: the protocol block owns the timer and protocol state. The exercise card owns the work for the current interval, round, step, item, or segment.

### Protocol block responsibilities

- protocol type/name/format, e.g. EMOM, Tabata, AMRAP, circuit, cluster
- timer mode, start, pause, resume, cancel, finished, and elapsed/remaining time
- current interval, round, step, item, segment, or phase
- phase labels such as WORK, Rest, Paused, Finished, or Cancelled
- protocol-level actions: Start Protocol, Pause, Resume, I did it!, I'm finished, Did not complete as prescribed, Record Notes, and Cancel
- the one-controlling-timer rule

### Exercise card responsibilities

- canonical exerciseId and exerciseName
- target reps, duration, load, and target RPE
- technique cue and session-specific coaching
- current assigned work within the protocol sequence
- actual reps, duration, load, and optional notes when an exception is recorded

## 5. Accepted state model

| State | Meaning | Primary controls |
| --- | --- | --- |
| Not Started | Protocol is prescribed but its timer is not running. | Start Protocol |
| Running | Timer is active. User sees current work and next preview where useful. | Pause, Cancel |
| Paused | Timer is frozen and the user chooses what to do next. | Resume, I'm finished, Record Notes, Cancel |
| Finished, not yet recorded | Timer naturally ended, but block is not marked done. | I did it!, Did not complete as prescribed |
| Done | User affirmatively recorded the naturally finished protocol as completed as prescribed. | No further primary protocol action |
| Cancelled / reset | User abandoned/reset the protocol. If never later finished, the workout-end challenge may mark it skipped. | Optional Start Protocol if restart is allowed |
| Exception input | User records actual reps/load/duration and optional notes after Did not complete as prescribed or Record Notes. | Save |

## 6. Running timer behavior

- While a timed protocol is running, do not show a per-interval Record button.
- While a timed protocol is running, do not show “Did not complete as prescribed” as a normal active-state button.
- Do not show a top-right Active badge; a visibly changing timer makes active state clear.
- Do not show top-right Paused/Finished/Stopped-style badges on active-state protocol cards.
- The running state shows Pause and Cancel below the active exercise/next preview.
- Pause uses the amber note-style treatment.
- Cancel uses a light red treatment and means abandon/reset this protocol block without marking it finished.
- The timer and interval/round/phase display are the visually dominant new elements inside the protocol block.
- The current interval/round number should be visually larger than surrounding words; the current number should use the orange accent.
- The current exercise card remains the place where the user sees the prescribed work and cue.
- Next exercise/phase preview should be shown where it helps the user prepare for transitions.
- Transition between assigned exercises happens at the protocol boundary, e.g. Swing interval -> Push-Up interval -> Swing interval.

## 7. Paused-state behavior

Pause is now the main decision point for a user who needs to interrupt the timer. No confirmation step is required for the paused-state actions; confirmation prompts would add frustrating friction during a workout.

- When Pause is tapped, freeze the protocol timer.
- Show one clear status message: “Paused. Resume when ready.”
- The ordinary Pause button disappears.
- Show Resume as a full-width green light-treatment button.
- Beneath Resume, show two half-width buttons: “I'm finished” and “Record Notes”.
- “I'm finished” uses a black but light treatment analogous to the green light treatment for Resume.
- “Record Notes” opens the same exception/actual-work input pattern used by “Did not complete as prescribed”.
- Beneath those two buttons, show a full-width Cancel button in light red.
- Cancel abandons/resets the protocol block. If it is never later marked finished, the broader workout-completion challenge can mark it skipped.

## 8. Natural finish behavior

- Natural timer expiration does not mark the block complete.
- At natural timer expiration, show “Finished!” in green, with extra vertical breathing room.
- The primary affirmative action is “I did it!”.
- The finished state also shows “Did not complete as prescribed” for exceptions.
- If the timer finishes and the user never taps “I did it!”, the protocol remains unresolved; the broader workout-finish challenge should catch this and ask whether unresolved protocol work should be marked skipped.
- Do not show a completion circle for the timed protocol block in this protocol-specific end state; use “I did it!” instead.

## 9. Cancel behavior

- Cancel replaces Stop as the primary abandonment action in the accepted v0.8 active protocol UI.
- Cancel means abandon/reset this protocol block, not complete it.
- Cancel should not require a confirmation step.
- Cancel may be tapped from the active running state or from the paused decision state.
- Cancelled/unresolved protocol work should remain available for the broader workout-finish challenge, which can later ask whether it should be marked skipped if it is never finished.
- Do not call cancelled work complete or partially complete merely because the user cancelled.

## 10. Exception and actual-work recording

- Exception input follows “Did not complete as prescribed” from the finished state, or “Record Notes” from the paused state.
- For multi-exercise protocols, allow the user to choose which exercise(s) the exception applies to, e.g. Swings, Push-Ups, or Both.
- For single-exercise protocols, do not ask which exercise; apply the exception to the protocol/exercise directly.
- Actual-work fields should be constrained unit fields, not open prose fields.
- For reps, load, duration, or similar actuals, show small numeric controls with up/down adjustment and units.
- Optional notes are separate from actual-work fields.
- Do not show Next preview, Pause, or Cancel inside the exception input card.
- Explanatory notes should otherwise be minimized throughout the protocol UI.

## 11. Copy and hierarchy rules

- Use concise titles that carry useful exercise/protocol meaning, e.g. “Kettlebell / Push-Up EMOM”.
- Do not repeat the broader workout title inside the protocol card.
- Use “10 intervals · 1 every minute · 10 minutes” rather than “Every 1:00”.
- Use “Alternate: 10 Kettlebell Swings one minute, 8 Push-Ups the next minute, 5 rounds of each.” for the EMOM description.
- Use “Tabata Finisher” when the block is intended as a finisher.
- Use “Rest” rather than “Recovery” for Tabata rest phases.
- Minimize notes and helper text; the timer, title, phase, and controls should carry the design.

## 12. Protocol-specific display patterns

### EMOM / E2MOM / E3MOM / alternating intervals

- Show countdown to next interval boundary.
- Show Interval X of Y, with the current number larger and orange.
- Show the current assigned exercise and the next exercise preview.
- During active intervals, show Pause and Cancel only.
- Do not require per-interval recording.

### Tabata / HIIT / work-rest intervals

- Show the phase label WORK or Rest.
- For Tabata, use eight rounds of 20 seconds work and 10 seconds rest; include the final rest phase if the protocol is prescribed that way.
- Use the same Pause/Cancel active controls as EMOM.
- Do not show Active badges in the top-right corner.

### AMRAP / fixed rounds / circuits / for-time / ladders / chippers

- Use the same block ownership and action rules.
- Show progress by round, step, item, or current work target depending on the protocol.
- Timer expiry or cap expiry should not auto-complete the block; the user still needs the appropriate finish action.

### Complexes and flows

- Present the exercises as one uninterrupted sequence.
- Emphasize sequence order, shared load where applicable, and “move directly to next exercise” guidance.
- Use the same protocol-level Pause/Cancel and finish rules.

### Cluster sets and fixed rest-pause

- Cluster/rest-pause can display the timer inside the exercise card because the protocol is embedded in the exercise prescription.
- Show current segment, recovery countdown, and upcoming segment.
- Use the same active controls: Pause and Cancel.
- Do not show Did not complete as prescribed during the active running state.
- No adaptive myo-rep logic is included.

## 13. Relationship to ordinary strength workout UI

- Ordinary strength exercises continue to use the main workout execution UI and static rest guidance.
- Do not apply protocol timer controls to ordinary set rest.
- Do not add ordinary rest countdowns, Skip Rest, +15/+30 seconds, presets, or standalone timers.
- If a screen is an ordinary dumbbell/barbell/cable exercise without a protocol block, the ordinary workout UI rules win.

## 14. Accepted v0.8 mockup mapping

- Card 1: Kettlebell / Push-Up EMOM prescription and Start Protocol.
- Card 2: active Swing interval with Pause and Cancel; no Active badge.
- Card 3: active Push-Up interval with Pause and Cancel; no Active badge.
- Card 4: transition back to Swing interval with Pause and Cancel; no Active badge.
- Card 5: paused EMOM decision state: Resume, I'm finished, Record Notes, Cancel.
- Card 6: Finished! with I did it! and Did not complete as prescribed.
- Card 7: Cancelled / reset state.
- Card 8: Did not complete / notes input with constrained numeric unit fields and optional notes.
- Card 9: Tabata Finisher work phase with Pause and Cancel; no Active badge.
- Card 10: Tabata Finisher Rest phase with Pause and Cancel; no Active badge.
- Card 11: Cluster/rest-pause recovery inside an exercise card with Pause and Cancel; no Active badge.

## 15. Decisions captured from mockup evolution

- Per-interval Record buttons were removed; normal completion during active timed work is assumed unless the user intervenes.
- Forced Review Required cleanup screens were rejected.
- Complete Block circles were rejected for timed protocol end states; finish uses a button instead.
- Top-right Active/Finished/Stopped-style chips were removed from accepted active cards because they add clutter.
- Stop was replaced by Cancel as the primary abandonment/reset action.
- The paused state became the key decision screen for Resume, I'm finished, Record Notes, and Cancel.
- Exception actual-work input moved away from open prose and toward constrained numeric fields with units.
- The broader workout-finish challenge remains the safety net for unresolved/cancelled protocol work.

## 16. Backend/schema/API implications to inspect

- Whether workout blocks can represent protocol type, protocol title, format, total intervals/rounds/steps, phase structure, and exercise sequence.
- Whether canonical exercise identities can remain canonical inside protocol blocks without creating protocol-specific exercises.
- Whether timer state can represent not started, running, paused, finished-not-recorded, done, cancelled/reset, and exception recorded.
- Whether Pause/Resume can reconstruct accurately after reload/backgrounding.
- Whether Cancel can mark the protocol as unresolved/reset/abandoned without falsely completing or partially completing it.
- Whether the workout-finish challenge can detect unresolved protocol blocks and ask whether they should be marked skipped.
- Whether exception actuals can store constrained fields: reps, load, duration, RPE, and optional notes, scoped to one exercise, multiple exercises, or a single-exercise protocol.
- Whether validators can allow protocol blocks while preserving existing ordinary exercise/set validation.
- Whether GPT Action schemas need extensions to prescribe protocol blocks safely.
- Whether Firestore rules need updates for protocol lifecycle transitions.

## 17. Functional acceptance checklist

- Can create a planned workout with a canonical Kettlebell Swing / Push-Up alternating EMOM block.
- Can start the workout without automatically starting the protocol.
- Can start the protocol block separately.
- Can display current interval, timer, active exercise, and next exercise preview.
- Can pause the protocol and show Resume, I'm finished, Record Notes, and Cancel.
- Can cancel/reset a running or paused protocol without marking it complete.
- Can naturally finish the timer and require the user to press I did it! before completion is recorded.
- Can record exceptions through constrained actual fields plus optional notes.
- Can leave unresolved protocol work for the workout-finish challenge instead of silently completing it.
- Can support Tabata work/rest phase display and cluster/rest-pause segment/recovery display under the same one-timer limitation.
- Does not add ordinary strength-training rest timers.

## 18. Questions for the functionality workstream

- What is the smallest schema extension that supports this protocol block state model cleanly?
- Should Cancel be represented as cancelled, reset, skipped-candidate, unresolved, or another backend status?
- How should “I'm finished” from the paused state map to final protocol status when the timer has not naturally expired?
- How should exception actuals be represented for multi-exercise protocols and single-exercise protocols?
- What frontend-visible lifecycle state should exist after Cancel if the user wants to restart the protocol?
- What validation rules protect against protocol blocks accidentally becoming new exercise catalog entries?
- What fields must be exposed to the Strength AI GPT so it can prescribe these structures safely?

Artifacts in the v0.8 package: Structured_Protocols_UX_Extension_v0.8.docx, structured-protocols-static-mockups-v0.8.html, and README.md.
