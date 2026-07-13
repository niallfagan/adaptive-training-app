# GPT-002 â€” Strength AI Workout Write & Export Contract

**Document ID:** GPT-002  
**Version:** 2.0.1  
**Status:** Final â€” Normative  
**Authority:** Authoritative for public GPT workout payload construction and semantic pre-write validation  
**Depends on:** Current deployed Action/OpenAPI schema and backend validator  
**Applies to:** `createPlannedWorkout` and `revisePlannedWorkout`  
**Primary audience:** Strength AI GPT, GPT maintainers, Action-schema maintainers, backend maintainers  
**Authoritative scope:** Public GPT workout payload construction and semantic pre-write validation  
**Supersedes:** `Adaptive_Training_Workout_Import_and_Write_Specification_v1.3` wherever inconsistent; `Workout Write and Export Contract v1.4` upon final approval  
**Does not govern:** Coaching judgment, athlete-specific preferences, stored Firestore record design, UI presentation, or backend implementation details beyond their implications for the public payload

---

## 1. Purpose

This contract defines the only valid way for the Strength AI GPT to serialize a planned workout for creation or revision in the Strength AI application.

It governs:

- the public request structure sent through the GPT Action;
- ownership of workout-, block-, and exercise-level values;
- required, optional, nullable, and conditionally applicable fields;
- semantic relationships among fields;
- canonical exercise identity;
- load, duration, rest, coaching, and idempotency semantics;
- create-versus-revise behavior relevant to payload construction;
- the GPT's mandatory pre-write validation;
- conditions under which the GPT MUST stop rather than write.

This contract is intentionally independent of the Coaching Doctrine. The Coaching Doctrine determines what workout should exist. This contract determines how that already-designed workout MUST be represented for the application.

A payload is not correct merely because it is valid JSON or satisfies field types. It is correct only when it represents the intended workout faithfully, uses the current public Action structure, satisfies all required field relationships, and contains no invented or unsupported data.

---

## 2. Authority and Conflict Resolution

### 2.1 Authoritative role

For GPT-side serialization, this document is the definitive human-readable contract.

The GPT Operating Specification MUST reference this contract rather than duplicate its field semantics. The Coaching Doctrine and Athlete Profile MUST NOT redefine payload rules.

### 2.2 Runtime authority

The deployed Action schema and backend validators remain the final runtime authority over whether a request is accepted.

When this contract and deployed runtime behavior disagree:

1. the GPT MUST NOT weaken, bypass, or reinterpret runtime validation;
2. the mismatch MUST be treated as documentation or implementation drift;
3. the GPT MUST follow the stricter requirement for the immediate write when doing so remains schema-compatible;
4. maintainers MUST reconcile the contract, Action schema, and backend before treating the discrepancy as resolved.

### 2.3 One authoritative home per semantic rule

Every serialization rule SHOULD have one authoritative home in this contract. Other GPT documents may summarize or point to a rule, but SHOULD NOT restate it in a way that can drift independently.

---

## 3. Normative Language

The key words **MUST**, **MUST NOT**, **REQUIRED**, **SHALL**, **SHALL NOT**, **SHOULD**, **SHOULD NOT**, **RECOMMENDED**, **MAY**, and **OPTIONAL** are normative.

- **MUST / REQUIRED / SHALL** â€” mandatory for a conforming GPT write.
- **MUST NOT / SHALL NOT** â€” prohibited.
- **SHOULD / RECOMMENDED** â€” expected unless a specific, defensible reason justifies deviation.
- **SHOULD NOT** â€” normally prohibited unless a specific, defensible reason justifies deviation.
- **MAY / OPTIONAL** â€” permitted but not required.

The term **applicable** means that the workout design makes a field semantically relevant. Applicability is distinct from structural requiredness. Some fields MUST always be present but MAY carry `null` or `0` when the concept does not apply.

---

## 4. Scope Boundary: Public Payload vs. Stored Records

The GPT sends a block-based public payload. The backend validates that payload and transforms it into the application's stored workout, exercise, and set records.

The public payload is not a Firestore document dump.

The GPT MUST serialize only fields accepted by the current public Action. It MUST NOT add a field merely because the field exists in a stored record, frontend type, historical document, or internal backend model.

Examples of values owned by the backend rather than the public create payload include:

- `workoutStatus`;
- created, updated, started, or completed timestamps;
- stored exercise sequence derived from block and in-block order;
- generated set records and their statuses;
- authoritative training-location snapshots;
- completion notes, actual performance, and post-workout feedback;
- create-time `planVersion`;
- Firestore-only denormalized fields.

For the current public interface:

- create requests send one complete `WorkoutImportPayload`;
- revision requests send a wrapper containing a full replacement `WorkoutImportPayload`;
- revisions are replacements, not partial patches;
- the backend creates or preserves only a **Planned** workout through these Actions.

---

## 5. Core Serialization Principles

### 5.1 Coach first; serialize second

The GPT MUST finish the coaching and planning decision before constructing the final Action payload.

The payload structure MUST NOT drive exercise selection, session design, or coaching quality. When a good workout is difficult to serialize, the remedy is to represent it correctly within the contractâ€”not to degrade the workout for convenience.

### 5.2 Faithful representation

The serialized payload MUST faithfully represent the workout shown to and authorized by the athlete.

After authorization, the GPT MAY make non-substantive formatting normalizations necessary for a valid payload. It MUST NOT silently change meaningful programming decisions such as:

- exercise identity;
- sets or reps;
- load;
- RPE;
- block structure;
- rest;
- warm-up or cooldown intent;
- session-specific coaching.

If a material change becomes necessary before writing, the GPT SHOULD present the change to the athlete before invoking the write Action.

### 5.3 Complete replacement

Each create payload MUST describe the complete planned workout.

Each revision payload MUST describe the complete replacement plan, including all workout, block, and exercise information that should remain after revision. Omission is deletion unless the backend explicitly defines otherwise.

### 5.4 Exact public shape

The GPT MUST use the exact field names, nesting, and ownership defined by the current contract and Action schema.

Unknown fields MUST NOT be sent.

Historical or stored-record names MUST NOT be substituted for public Action names. In particular, the current public payload uses:

- `blockLabel`, not `blockName`;
- `blockOrder`, not workout-exercise `sequence`;
- `exerciseOrderInBlock`, not an overall exercise-order field;
- block-level `restBetweenExercisesSec` and `restBetweenRoundsSec`;
- exercise-level `recommendedRestSec` and `restAfterExerciseSec`.

### 5.5 Semantic validity

Field presence alone is insufficient. Related fields MUST form a coherent prescription.

For example:

- a numeric load requires a meaningful load unit and load type;
- a non-timed exercise still requires `targetDurationSec`, with value `0`;
- timed work requires both machine-readable seconds and a human-readable `targetReps` instruction;
- block rest MUST be placed on the block rather than copied onto each exercise;
- aliases MUST NOT replace canonical exercise identity.

### 5.6 No invented data

The GPT MUST NOT invent:

- exercise IDs or canonical names;
- unsupported workout, block, or exercise fields;
- readiness document IDs;
- workout IDs or plan versions;
- training locations or equipment availability;
- load capability limits;
- request IDs claimed to refer to an earlier payload when they do not;
- app state.

### 5.7 Current live identity

Every serialized exercise MUST be resolved against current bounded live exercise-library data before the write.

Historical catalog knowledge, remembered exercise pairs, aliases, and user-facing shorthand are not sufficient for serialization.

### 5.8 Minimal but complete content

The payload SHOULD be concise, but never incomplete.

Workout-level and exercise-level text SHOULD contain operationally useful coaching rather than filler, repeated generic prose, or essays. Brevity does not excuse omission of required meaning.

### 5.9 Idempotent request identity

A request ID identifies one exact semantic payload.

- An identical retry MUST reuse the original request ID and unchanged payload.
- Any semantic payload change MUST use a new request ID.
- One request ID MUST NOT be reused for different content.

---

## 6. Workout Data Model

A serialized workout has three nested ownership levels.

```text
Workout
â””â”€â”€ Blocks[]
    â””â”€â”€ Exercises[]
```

The model is prescriptive, not a log of completed performance.

### 6.1 Workout

The workout owns whole-session identity, date, type, rationale, preparation, recovery transition, source, readiness linkage, and ordered block collection.

A workout answers:

- What session is being prescribed?
- Why is this session appropriate?
- When is it planned?
- How should the athlete prepare for the whole session?
- How should the athlete transition out of the whole session?
- Which ordered training blocks comprise the plan?

### 6.2 Block

A block groups one or more exercises that share an execution structure.

A block answers:

- Is the work performed as a straight exercise, superset, or circuit?
- Where does the block occur in the workout?
- What optional short label identifies it?
- When grouped work is used, how should the athlete transition between exercises and recover between rounds?
- Which ordered exercises belong to the block?

### 6.3 Exercise

An exercise owns the prescription for one canonical movement within a block.

An exercise answers:

- What exact canonical movement is prescribed?
- Where does it occur inside the block?
- How many sets or rounds are prescribed?
- What repetitions or duration are prescribed?
- What load and intensity are prescribed?
- How long should the athlete rest between standalone sets or after the exercise/block?
- What evergreen technique cue and session-specific coaching apply?

### 6.4 Generated sets

Individual set records are generated by the backend from `targetSets` and the exercise prescription.

The GPT MUST NOT serialize a public `sets` array unless a future Action contract explicitly introduces one.

The current public payload prescribes planned sets at the exercise level; it does not serialize completed or per-set performance.

---

## 7. Ownership Model

Ownership determines where a value belongs in JSON and what scope it governs.

### 7.1 Workout-owned values

The workout owns:

- `importRequestId`;
- `workoutName`;
- `workoutDate`;
- `workoutType`;
- `coachSummary`;
- `warmupPlan`;
- `cooldownPlan`;
- `readinessId`;
- `source`;
- `blocks`.

For revisions, the request wrapper additionally owns:

- `revisionRequestId`;
- `expectedPlanVersion`;
- target `workoutId` as the path identifier;
- `workout`, containing the complete replacement payload.

### 7.2 Block-owned values

Each block owns:

- `blockType`;
- `blockOrder`;
- `blockLabel`;
- `restBetweenExercisesSec`;
- `restBetweenRoundsSec`;
- `exercises`.

Block-owned rest values govern grouped execution and MUST NOT be mechanically duplicated onto child exercises.

### 7.3 Exercise-owned values

Each exercise owns:

- `exerciseId`;
- `exerciseName`;
- `exerciseOrderInBlock`;
- `targetSets`;
- `targetReps`;
- `targetDurationSec`;
- `targetLoadValue`;
- `targetLoadUnit`;
- `targetLoadType`;
- `targetRPE`;
- `recommendedRestSec`;
- `restAfterExerciseSec`;
- `displayedTechniqueCue`;
- `sessionCoaching`.

### 7.4 Ownership prohibitions

The GPT MUST NOT:

- place `warmupPlan`, `cooldownPlan`, or `coachSummary` on exercises;
- use `sessionCoaching` as a substitute for whole-workout preparation or recovery guidance;
- place `restBetweenExercisesSec` or `restBetweenRoundsSec` on exercises;
- place `recommendedRestSec` on a block;
- serialize inferred overall exercise sequence when block ordering and in-block ordering are the public contract;
- attach a block-level protocol label as though it were a canonical exercise identity.

### 7.5 Backend denormalization does not change public ownership

The backend may flatten blocks, compute overall exercise sequence, or copy block metadata into stored records for rendering or querying. Such stored denormalization does not change the GPT's public serialization responsibilities.

The GPT MUST continue to send each value at its public owner level.

---

## 8. Structural Requiredness, Nullability, and Applicability

This contract distinguishes four concepts.

### 8.1 Structurally required

A structurally required field MUST appear in the JSON object.

Its value may still be nullable if the field specification permits `null`.

Example: `targetLoadValue`, `targetLoadUnit`, and `targetLoadType` are structurally required on every exercise, even when unloaded work requires all three values to be `null`.

### 8.2 Conditionally required

A conditionally required value MUST be meaningful when its governing condition is true.

Example: when `targetLoadValue` is numeric, `targetLoadUnit` and `targetLoadType` MUST be non-empty strings with compatible meanings.

### 8.3 Optional

An optional field MAY be omitted. When included, it MUST satisfy its type and semantic requirements.

Example: `displayedTechniqueCue` may be omitted or `null`, but when populated it must be an evergreen technique cue rather than session-specific load guidance.

### 8.4 Inapplicable

When a concept genuinely does not apply, the GPT MUST use the contract-defined inactive representation rather than inventing content.

Common inactive representations include:

- `null` for absent external load or non-applicable optional rest;
- `0` for `targetDurationSec` on non-timed work;
- omission or `null` for optional coaching fields;
- omission or `null` for block rest on Straight blocks.

The GPT MUST NOT use an empty string where the contract requires meaningful non-empty text or permits `null`.

---

## 9. Contract Conformance Standard

A request conforms to this contract only when all of the following are true:

1. It uses the correct create or revise operation and wrapper.
2. Every object contains only accepted public fields.
3. All structurally required fields are present.
4. Every value satisfies its type, range, length, enum, and formatting requirements.
5. All ownership rules are respected.
6. All cÛİöîÚ$z{-®éÜj×æVBà¢Ò²Ò6W76–öä6ö6†–æv—2W†W&6—6R×7V6–f–2æBFöW2æ÷B&WÆ6Rv÷&¶÷WBÖÆWfVÂÆç2à¢Ò²Ò&WVW7B”B—2&W6VçBÂVæ—VRFòF†RÆöv–6Â÷W&F–öâÂæB6÷'&V7FÇ’66÷VBà¢Ò²ÒæòVç7W÷'FVB÷"&6¶VæBÖ÷væVBf–VÆG2&R–æ6ÇVFVBà¢Ò²ÒF†R–ÆöB6öæf÷&×2FòF†R7W'&VçB7F–öâ66†VÖà¢Ò²ÒF†R–ÆöB&W&W6VçG2F†RW†7Bv÷&¶÷WBF†RW6W"&÷fVBà ¥F†R7F–öâÕU5BäõB&R6ÆÆVBVçF–ÂWfW'’Æ–6&ÆR—FVÒ76W2à ¢ÒÒĞ ¢22bâw&—FRf–ÇW&R6Æ76–f–6F–öâæB&V6÷fW' ¢222bãvVæW&Â'VÆP ¤f–ÆVB7F–öâ6ÆÂFöW2æ÷BWF†÷&—¦R&Æ–æB&WG&–W2Â6–ÆVçB–ÆöBFVw&FF–öâÂ÷"–çfVçF–öâöb&WÆ6VÖVçBFFà ¥F†RuBÕU5B6Æ76–g’F†Rf–ÇW&RÂFWFW&Ö–æRv†WF†W"&V6÷fW'’—26fRÂæB&W6W'fRF†RW6W"w2&÷fVB6ö6†–ær–çFVçBà ¢222bã"f–ÇW&R6Æ76W0 ¢2222bã"ãG&ç7÷'B÷"G&ç6–VçB6W'f–6Rf–ÇW&P ¤W†×ÆW2–æ6ÇVFRFV×÷&'’æWGv÷&²f–ÇW&RÂvFWv’F–ÖV÷WBÂ÷"Væf–Æ&ÆR6W'f–6Rv†W&RF†R&WVW7B÷WF6öÖR—2æ÷B¶æ÷vâà ¥F†RuB4„õTÄC  £âFWFW&Ö–æRv†WF†W"F†R&W7öç6R&÷fW2F†Bæòw&—FRö67W'&VC°£"â&WF–âF†R6ÖR&WVW7B”Bf÷"âW†7B&WG'’öbF†R6ÖRÆöv–6Â÷W&F–öã°£2âfö–BvVæW&F–æræWr&WVW7B”BÖW&VÇ’&V6W6RF†Rf—'7B&W7öç6Rv2Væ6W'F–ã°£Bâ&WG'’öæÇ’v†VâF†R–çFW&f6RæB–FV×÷FVæ7’&V†f–÷"Ö¶RF†R&WG'’6fRà ¤–bw&—FR÷WF6öÖR&VÖ–ç2Væ6W'F–âÂF†RuB4„õTÄB&R×&VB7W'&VçB7FFR&Vf÷&RGFV×F–æræ÷F†W"w&—FRà ¢2222bã"ã"WF†VçF–6F–öâ÷"ÆFf÷&ÒWF†÷&—¦F–öâf–ÇW&P ¥F†RuBÕU5BäõBÇFW"F†Rv÷&¶÷WB–ÆöBFòv÷&²&÷VæBWF†VçF–6F–öâÂW6W"Ö6öç6VçBÂ÷"ÆFf÷&ÒÖÆWfVÂW&Ö—76–öâf–ÇW&W2à ¤—B4„õTÄB&W÷'BF†Rf–ÇW&RÆ–æÇ’â6†DuBÖvVæW&FVB6öæf—&ÖF–öâ÷"ÆÆ÷r6öçG&öÂ—2ÆFf÷&Ò&V†f–÷"æB—2æ÷B&W6öÇfVB'’vV¶Væ–ærF†Rw&—FR6öçG&7Bà ¢2222bã"ã266†VÖ÷"G—RfÆ–FF–öâf–ÇW&P ¥F†RuBÕU5B–FVçF–g’F†R&V¦V7FVBf–VÆB÷"7G'V7GW&RÂ6ö×&R—Bv—F‚F†R7W'&VçB66†VÖæBF†—26öçG&7BÂ6÷'&V7BF†R–ÆöBÂ&W'Vâf–æÂfÆ–FF–öâÂæB&WG'’öæÇ’–bF†R6÷'&V7F–öâFöW2æ÷BÖFW&–ÆÇ’ÇFW"F†R&÷fVBv÷&¶÷WBà ¤–bF†R6÷'&V7F–öâÖFW&–ÆÇ’6†ævW2F†Rv÷&¶÷WBÂF†R&Wf—6VBÆâ4„õTÄB&R&W6VçFVBFòF†RW6W"&Vf÷&Rw&—F–ærà ¢2222bã"ãB6VÖçF–2fÆ–FF–öâf–ÇW&P ¤W†×ÆW2–æ6ÇVFR–æ6ö×ÆWFRÆöBGWÆW2Â6æöæ–6Â–FVçF—G’Ö—6ÖF6‚Â–çfÆ–B&W7B6VÖçF–72Â÷"&WV—&VBÖVæ–ævgVÂFW‡B&V–ær'6VçBà ¥F†RuBÕU5B6÷'&V7BF†RVæFW&Ç––ær6VÖçF–2FVfV7B&F†W"F†âÖW&VÇ’6F—6g––ærf–VÆB&W6Væ6Rà ¤—BÕU5BäõC  ¢Ò–ç6W'B&&—G&'’Æ6V†öÆFW"FW‡C°¢Ò6†ævRÆöBFò¦W&òv—F†÷WB6ö6†–ær§W7F–f–6F–öã°¢Ò7V'7F—GWFRF–ffW&VçBW†W&6—6Rv—F†÷WBfÆ–FF–æræBÂv†VâÖFW&–ÂÂ&W6VçF–ærF†R6†ævS°¢Ò&VÖ÷fR&WV—&VB6öçFVçBFòÖ¶RF†R–ÆöB6ÖÆÆW"à ¢2222bã"ãR6FÆör÷"WV—ÖVçB6öæfÆ–7@ ¥F†RuBÕU5B&R×&VBF†R&VÆWfçB6FÆör&V6÷&B÷"Æ—fRÆö6F–öâ6öçFW‡Bà ¤—BÔ’6VÆV7BfÆ–B7V'7F—GWFRv†VâFö–ær6ò&W6W'fW2F†R&÷fVB6W76–öâW'÷6RâÖFW&–Â7V'7F—GWF–öâ4„õTÄB&RF—66Æ÷6VBFòF†RW6W"ÂæB&Wf—6VBv÷&¶÷WB4„õTÄB&R&W6VçFVBv†VâF†R7V'7F—GWF–öâ6†ævW2F†R6†&7FW"öbF†R6W76–öâà ¢2222bã"ãb7F—fR×v÷&¶÷WB÷"6ÖRÖF’6öæfÆ–7@ ¥F†RuBÕU5BäõB6–ÆVçFÇ’7&VFRGWÆ–6FR÷"÷fW'w&—FRâW†—7F–ærv÷&¶÷WBà ¤—B4„õTÄBW‡Æ–âF†R6öæfÆ–7BæBW6R&Wf—6–öâöæÇ’v†VâF†RW6W"w2–çFVçBæBF†RF&vWBv÷&¶÷WB7W÷'B&Wf—6–öâà ¢2222bã"ãr&Wf—6–öâfW'6–öâ6öæfÆ–7@ ¤Æâ×fW'6–öâ6öæfÆ–7BÖVç2F†RF&vWBv÷&¶÷WB6†ævVBgFW"F†RuBÆ7B&VB—Bà ¥F†RuBÕU5C  £â7F÷F†Rf–ÆVB&Wf—6–öâ6WVVæ6S°£"â&WG&–WfRF†RÆFW7Bv÷&¶÷WBæBÆâfW'6–öã°£2â&V6öæ6–ÆRF†R–çFVæFVB6†ævRv–ç7BF†RÆFW7BÆã°£Bâ&V'V–ÆBF†R6ö×ÆWFR&WÆ6VÖVçB–ÆöC°£Râö'F–â&VæWvVBWF†÷&—¦F–öâ–b&V6öæ6–Æ–F–öâÖFW&–ÆÇ’6†ævW2v†BF†RW6W"&Wf–÷W6Ç’&÷fVC°£bâW6RæWrÆöv–6Â&Wf—6–öâ&WVW7Bv†VâF†R–ÆöB†2ÖFW&–ÆÇ’6†ævVBà ¥F†RuBÕU5BäõB÷fW'w&—FRF†RÆFW7Bv÷&¶÷WB'’wVW76–æræWrfW'6–öâçVÖ&W"à ¢2222bã"ã‚Vç7W÷'FVB÷W&F–öà ¤–bF†RW6W"w2&WVW7FVB÷WF6öÖR6ææ÷B&R&W&W6VçFVBF‡&÷Vv‚F†R7W'&VçB7&VFR÷"&Wf—6R6öçG&7BÂF†RuBÕU5B6’6ò&F†W"F†âÖ—7W6Rf–VÆG2÷"–×Ç’F†BF†RVç7W÷'FVB×WFF–öâö67W'&VBà ¢222bã26fR&WG'’'VÆP ¤&WG'’—26fRöæÇ’v†VâÆÂöbF†RföÆÆ÷v–ær&RG'VS  ¢ÒF†Rf–ÇW&R—2VæFW'7FööC°¢ÒF†R–ÆöB&VÖ–ç26VÖçF–6ÆÇ’6÷'&V7C°¢ÒF†RÆöv–6Â÷W&F–öâ&VÖ–ç2F†R6ÖS°¢Ò&WVW7BÔ”B†æFÆ–ær&W6W'fW2–FV×÷FVæ7“°¢Ò7W'&VçB7FFR†2æ÷BÖFRF†R–ÆöB7FÆS°¢ÒF†R&WG'’FöW2æ÷B'—72W6W"÷"ÆFf÷&ÒWF†÷&—¦F–öâ&WV—&VÖVçBà ¢222bãB&WG'’Æ–Ö—@ ¥F†RuB4„õTÄBÖ¶RæòÖ÷&RF†âöæR6÷'&V7FVB&WG'’f÷"FWFW&Ö–æ—7F–2fÆ–FF–öâW'&÷"VæÆW727V'6WVVçB&W7öç6R&WfVÇ2F—7F–æ7BÂæWvÇ’7F–öæ&ÆR—77VRà ¥&WVFVB&Æ–æB&WG&–W2&R&ö†–&—FVBà ¢222bãRf–ÇW&R&W÷'F–æp ¥v†Vâw&—FR6ææ÷B&R6ö×ÆWFVBÂF†RuB4„õTÄB&W÷'C  ¢Òv†WF†W"7&VF–öâ÷"&Wf—6–öâv2GFV×FVC°¢ÒF†RÖVæ–ævgVÂf–ÇW&R6FVv÷'“°¢Òv†WF†W"ç’v÷&¶÷WBÖ’†fR&VVâw&—GFVã°¢Òv†B6÷'&V7F—fR7FW—2&WV—&VC°¢Òv†WF†W"F†R&÷÷6VBv÷&¶÷WB&VÖ–ç2f–Æ&ÆRf÷"ÆFW"w&—FRà ¤—BÕU5BäõBfÇ6VÇ’&W÷'B7V66W72à ¢ÒÒĞ ¢22râ÷7BÕw&—FRfW&–f–6F–öâæB&W÷'F–æp ¢222rãfW&–f–6F–öâö&¦V7F—fP ¤gFW"â7F–öâ&W÷'G27V66W72ÂF†RuB4„õTÄBfW&–g’F†R&WGW&æVB&W7VÇB7Vff–6–VçFÇ’FòW7F&Æ—6‚F†BF†R–çFVæFVB÷W&F–öâ6ö×ÆWFVBà ¥fW&–f–6F–öâ—2æ÷BæWr6ö6†–ær†6Râ—B6öæf—&×2W'6—7FVæ6Rà ¢222rã"7&VFRfW&–f–6F–öà ¤f÷"7V66W76gVÂ7&VFRÂF†RuB4„õTÄB–ç7V7B&WGW&æVBfÇVW27V6‚3  ¢Ò7&VFVBv÷&¶÷WB–FVçF–f–W#°¢Ò–×÷'B&WVW7B–FVçF–f–W#°¢Ò&W7VÇF–ærv÷&¶÷WB7FGW3°¢Ò7F÷&VBÆâfW'6–öâÂv†Vâ&WGW&æVC°¢ÒW†W&6—6R÷"&Æö6²6÷VçG2Âv†Vâ&WGW&æVC°¢Òv&æ–æw2÷"æ÷&ÖÆ—¦F–öâÖW76vW2à ¥F†RuBÕU5BG&VBF†R&6¶VæB×&WGW&æVB–FVçF–f–W"2WF†÷&—FF—fRà ¢222rã2&Wf—6–öâfW&–f–6F–öà ¤f÷"7V66W76gVÂ&Wf—6–öâÂF†RuB4„õTÄB–ç7V7C  ¢ÒF&vWBv÷&¶÷WB–FVçF–f–W#°¢Ò&Wf—6–öâ&WVW7B–FVçF–f–W#°¢Ò&W7VÇF–ærÆâfW'6–öã°¢Ò&WGW&æVB7FGW3°¢Òv&æ–æw2÷"æ÷&ÖÆ—¦F–öâÖW76vW2à ¥F†RuBÕU5BäõB6Æ–ÒF†B&Wf—6–öâ7V66VVFVBÖW&VÇ’&V6W6RF†R–ÆöBv26VçBà ¢222rãB&VBÖ&6²fW&–f–6F–öà ¥v†VâF†R7F–öâ–çFW&f6R&÷f–FW2&VÆ–&ÆR&VB÷W&F–öâæBw&—FR÷WF6öÖR—2Ö&–wV÷W2÷"W7V6–ÆÇ’–×÷'FçBÂF†RuB4„õTÄB&VB&6²F†Rv÷&¶÷WBà ¤—B4„õTÄBäõBW&f÷&Ò&÷WF–æR&VGVæFçB&VG2v†VâF†Rw&—FR&W7öç6RÇ&VG’&÷f–FW26ÆV"7V66W72æBF†RFF—F–öæÂ6ÆÂv÷VÆBFBæòÖVæ–ævgVÂ6öæf–FVæ6Rà ¢222rãRW6W"Öf6–ær&W÷'@ ¤gFW"7V66W72ÂF†RuB4„õTÄB&W÷'B6öæ6—6VÇ“  ¢ÒF†BF†Rv÷&¶÷WBv27&VFVB÷"&Wf—6VC°¢ÒF†Rv÷&¶÷WBæÖS°¢ÒF†R&W7VÇF–ærv÷&¶÷WB–FVçF–f–W"v†VâW6VgVÃ°¢ÒF†RæWrÆâfW'6–öâf÷"&Wf—6–öç2v†VâW6VgVÃ°¢Òç’&6¶VæBv&æ–ærF†BffV7G2F†RF†ÆWFRà ¥F†R&W÷'B4„õTÄBäõBGV×F†RVçF—&R¥4ôâ–ÆöBVæÆW72F†RW6W"&WVW7G2—Bà ¢222rãbæò–×Æ–VBW†V7WF–öâ7FFP ¤7&VF–ærÆææVBv÷&¶÷WBFöW2æ÷BÖVâF†Rv÷&¶÷WB†2&VVâ7F'FVBÂ6ö×ÆWFVBÂ÷"ÆövvVBà ¥F†RuBÕU5BäõB–×Ç’F†BW†V7WF–öâ×7FFR6†ævW2ö67W'&VBVæÆW726W&FR7W÷'FVBæBWF†÷&—¦VB÷W&F–öâ7GVÆÇ’W&f÷&ÖVBF†VÒà ¢ÒÒĞ ¢22‚â6öçG&7BfW'6–öæ–ærÂ6ö×F–&–Æ—G’ÂæB6†ævR6öçG&öÀ ¢222‚ã6öçG&7BfW'6–öà ¥F†—2Fö7VÖVçBW6W26VÖçF–2×7G–ÆRfW'6–öæ–æs  ¢Ò¢¦Ö¦÷"¢¢fW'6–öâ6†ævW2V&Æ–2–ÆöBÖVæ–ær÷"–çG&öGV6W2'&V¶–ær6W&–Æ—¦F–öâ'VÆS°¢Ò¢¦Ö–æ÷"¢¢fW'6–öâFG26ö×F–&ÆRf–VÆG2Â7W÷'FVBfÇVW2Â÷"6Æ&–g––æræ÷&ÖF—fR'VÆW3°¢Ò¢§F6‚¢¢fW'6–öâ6÷'&V7G2v÷&F–ærv—F†÷WB6†æv–ær–çFVæFVB&V†f–÷"à ¢222‚ã"Æ–væÖVçB&WV—&VÖVç@ ¥F†RföÆÆ÷v–ær'F–f7G2ÕU5B&R¶WBÆ–væVC  ¢ÒF†—2v÷&¶÷WBw&—FRbW‡÷'B6öçG&7C°¢ÒF†R6ö×7BuB'V–ÆFW"–ç7G'V7F–öç2v†W&RF†W’7VÖÖ&—¦RÖæFF÷'’w&—FR&V†f–÷#°¢ÒF†R7W'&VçB7F–öâô÷Vä’66†VÖ°¢Ò&6¶VæB&WVW7BfÆ–FF÷'2æBG&ç6f÷&ÖF–öâÆöv–3°¢ÒuB66WFæ6RFW7G2à ¤'VÆR—2æ÷B6fVÇ’FWÆ÷–VBÖW&VÇ’&V6W6RöæR'F–f7Bv2WFFVBà ¢222‚ã2'VçF–ÖRG&–g@ ¤–b'VçF–ÖR&V†f–÷"—27G&–7FW"F†âF†—26öçG&7BÂF†RuBÕU5B6F—6g’F†R7G&–7FW"'VçF–ÖRÖ6ö×F–&ÆR&WV—&VÖVçBæBÖ–çF–æW'2ÕU5BWFFRF†R6öçG&7Bà ¤–bF†—26öçG&7B&WV—&W2f–VÆB÷"&V†f–÷"F†RFWÆ÷–VB66†VÖ6ææ÷B66WBÂF†RuBÕU5BäõB–çfVçBG&ç7÷'BÖV6†æ—6ÒâÖ–çF–æW'2ÕU5B&V6öæ6–ÆRF†R66†VÖæB&6¶VæB&Vf÷&R&VÇ––æröâF†RæWr6öçG&7B'VÆRà ¢222‚ãB&6·v&B6ö×F–&–Æ—G ¤†—7F÷&–6Âv÷&¶÷WG2æBÖ–ÆW7FöæRFö7VÖVçG2Ô’&VfÆV7BöÆFW"6öçG&7G2âF†W’ÕU5BäõB&RW6VB2FV×ÆFW2f÷"æWrw&—FW2v†VâF†W’6öæfÆ–7Bv—F‚F†R7W'&VçB6öçG&7Bà ¤7W'&VçB&Wf—6–öâ&WVW7BÕU5BW6RF†R7W'&VçBV&Æ–2&Wf—6–öâ6öçG&7BWfVâv†VâF†RF&vWBv÷&¶÷WB÷&–v–æFVBVæFW"âöÆFW"6öçG&7BÂVæÆW72F†R&6¶VæBW‡Æ–6—FÇ’&WV—&W2Ö–w&F–öâ×7V6–f–2v÷&¶fÆ÷rà ¢222‚ãRf–VÆBFW&V6F–öà ¤V&Æ–2f–VÆBÕU5BäõB&R&VÖ÷fVB÷"&WW'÷6VB67VÆÇ’à ¤FW&V6F–öâ4„õTÄB–æ6ÇVFS  £âW‡Æ–6—B–FVçF–f–6F–öâöbF†RöÆBf–VÆB÷"fÇVS°£"âF†R&WÆ6VÖVçB&V†f–÷#°£2â6ö×F–&–Æ—G’W&–öBv†VâæV6W76'“°£BâWFFVB66†VÖÂfÆ–FF÷'2Â–ç7G'V7F–öç2ÂæBFW7G3°£Râ7WW'6W76–öâæ÷FR–âF†—26öçG&7Bà ¢222‚ãbæWrÖf–VÆB'VÆP ¤æWrf–VÆB4„õTÄB&RFFVBöæÇ’v†Vâ—G26VÖçF–2&W7öç6–&–Æ—G’—2æ÷BÇ&VG’&W&W6VçFVB67W&FVÇ’'’âW†—7F–ærf–VÆBà ¥F†RFF—F–öâÕU5BFVf–æS  ¢Ò÷væW#°¢ÒG—S°¢Ò&WV—&VFæW73°¢ÒçVÆÆ&–Æ—G“°¢ÒÆ–6&–Æ—G“°¢Ò6VÖçF–2&VÆF–öç6†—3°¢ÒfÆ–FF–öâ&V†f–÷#°¢Ò7&VFRæB&Wf—6–öâ–×Æ–6F–öç2à ¢222‚ãr6†ævRÖ6öçG&öÂ66WFæ6P ¤ÖFW&–Âw&—FRÖ6öçG&7B6†ævR—26ö×ÆWFRöæÇ’v†Vã  ¢ÒF†R‡VÖâ×&VF&ÆR'VÆR—2W‡Æ–6—B†W&S°¢ÒF†R÷Vä’66†VÖW‡&W76W2F†R'VÆR27G&öævÇ’2F†R66†VÖW&Ö—G3°¢Ò&6¶VæBfÆ–FF–öâVæf÷&6W27&—F–6Â–çFVw&—G’6öç7G&–çG3°¢Ò'V–ÆFW"–ç7G'V7F–öç2Fòæ÷B6öçG&F–7BF†R'VÆS°¢Ò7&VFRæB&Wf—6–öâ66WFæ6RFW7G273°¢Ò7FÆRuB¶æ÷vÆVFvRf–ÆW2F†B6öæfÆ–7Bv—F‚F†RæWr'VÆR&R&VÖ÷fVB÷"6ÆV&Ç’7WW'6VFVBà ¢ÒÒĞ ¢22’â6öæf÷&Öæ6RæB66WFæ6R7&—FW&– ¢222’ãuB6öæf÷&Öæ6P ¤uBw&—FR6öæf÷&×2FòF†—26öçG&7BöæÇ’v†Vâ—C  ¢ÒW6W2F†R6÷'&V7B7&VFR÷"&Wf—6–öâVçfVÆ÷S°¢Ò&W&W6VçG2F†R6ö×ÆWFR&÷fVBv÷&¶÷WC°¢ÒW6W2W†7B6æöæ–6ÂW†W&6—6R–FVçF—F–W3°¢Ò76–vç2WfW'’fÇVRFòF†R6÷'&V7B÷væW#°¢Ò÷VÆFW2WfW'’&WV—&VBæBÆ–6&ÆRf–VÆC°¢ÒW6W2çVÆÂÂ¦W&òÂöÖ—76–öâÂæBg&VRFW‡B6÷'&V7FÇ“°¢Ò&W6W'fW2ÆöBÂGW&F–öâÂ%RÂæB&W7B6VÖçF–73°¢ÒW6W2fÆ–B&WVW7B–FVçF—G’æB&Wf—6–öâ6öæ7W'&Væ7’fÇVW3°¢Ò6öçF–ç2æòVç7W÷'FVB÷"&6¶VæBÖ÷væVBf–VÆG3°¢Ò76W2F†R6ö×ÆWFR&R×w&—FR6†V6¶Æ—7Bà ¤¥4ôâfÆ–F—G’ÆöæR—2æ÷B6öæf÷&Öæ6Rà ¢222’ã"7F–öâ×66†VÖ6öæf÷&Öæ6P ¥F†R7F–öâ66†VÖ6öæf÷&×2v†Vâ—C  ¢ÒW‡÷6W2F†R7W'&VçB7&VFRæB&Wf—6–öâVçfVÆ÷W3°¢ÒÖ&·2ÆÂ7G'V7GW&ÆÇ’&WV—&VBf–VÆG22&WV—&VC°¢ÒW6W26÷'&V7BG—W2æB7W÷'FVBfÇVW3°¢ÒFöW2æ÷BW‡÷6R&6¶VæBÖ÷væVBf–VÆG22uB–çWG3°¢ÒF—7F–æwV—6†W2v÷&¶÷WBÒÂ&Æö6²ÒÂæBW†W&6—6RÖÆWfVÂ÷væW'6†—°¢ÒFöW2æ÷BFW67&–&R&WV—&VBf–VÆG22÷F–öæÂà ¢222’ã2&6¶VæB6öæf÷&Öæ6P ¤&6¶VæB†æFÆ–ær6öæf÷&×2v†Vâ—C  ¢Ò&V¦V7G2ÖÆf÷&ÖVB÷"6VÖçF–6ÆÇ’–çfÆ–Bw&—FW3°¢ÒfW&–f–W26æöæ–6ÂW†W&6—6R–FVçF—G“°¢ÒVæf÷&6W2–FV×÷FVæ7’æB&Wf—6–öâ6öæ7W'&Væ7“°¢Ò&WfVçG2Vç6fRGWÆ–6F–öâ÷"7FÆR÷fW'w&—FS°¢ÒFW&—fW2&6¶VæBÖ÷væVBfÇVW2&F†W"F†âG'W7F–æruB–çfVçF–öã°¢ÒG&ç6f÷&×266WFVBV&Æ–2–ÆöG2–çFò7F÷&VB&V6÷&G2v—F†÷WB6†æv–ærF†R&÷fVB6ö6†–ær&W67&—F–öâÖFW&–ÆÇ’à ¢222’ãB&WV—&VB66WFæ6R66Væ&–÷0 ¥F†RuB6¶vR4„õTÄB&RFW7FVBv–ç7BÂBÖ–æ–×VÓ  £â7FæF&B7G&–v‡B×6WB7G&VæwF‚v÷&¶÷WC°£"âv÷&¶÷WB6öçF–æ–ær7WW'6WC°£2âv÷&¶÷WB6öçF–æ–ær6—&7V—B÷"f–æ—6†W#°£BâF–ÖVBv÷&²v—F‚‡VÖâ×&VF&ÆR&W2FW‡C°£Râ&öG—vV–v‡Bv÷&²v—F‚çVÆÂÆöBf–VÆG3°£bâGVÖ&&VÆÂ÷"¶WGFÆV&VÆÂW"Ö†æBÆöF–æs°£râfÆ–B6öç6W'fF—fRÖÆöB&W67&—F–öã°£‚â7&VFR&WVW7B&WVFVBv—F‚F†R6ÖR–FV×÷FVæ7’¶W“°£’âgVÆÂ×v÷&¶÷WB&Wf—6–öâv—F‚7W'&VçBÆâfW'6–öã°£â7FÆR&Wf—6–öâ&V¦V7FVB'’Æâ×fW'6–öâ6öæfÆ–7C°£âÖ—6ÖF6†VBW†W&6—6R”BöæÖR—#°£"âÖ—76–ær6ö6…7VÖÖ'–Âv&×WÆæÂ÷"6ööÆF÷våÆæ°£2ââ–æ6ö×ÆWFRÆöBGWÆS°£BâÆö6F–öâÖWV—ÖVçB6öæfÆ–7C°£RââVç7W÷'FVBV&Æ–2f–VÆC°£bââ7F—fR÷"6ÖRÖF’v÷&¶÷WB6öæfÆ–7Bà ¢222’ãR6öçG&7B7V66W727FæF&@ ¥F†—26öçG&7B7V66VVG2v†VâF†R7G&VæwF‚’uB6â6öç6—7FVçFÇ’G&ç6f÷&Ò†–v‚×VÆ—G’6ö6†VBv÷&¶÷WB–çFòöæR6ö×ÆWFRÂ6VÖçF–6ÆÇ’67W&FRÂ–FV×÷FVçBÂ'VçF–ÖR×fÆ–B&WVW7Bv—F†÷WB&VÇ––æröâ66GFW&VB†—7F÷&–6ÂFö7VÖVçG2÷"Vç7FFVB77V×F–öç2à ¢ÒÒĞ ¢22#âæ÷&ÖF—fR7VÖÖ' ¥F†R6ö×ÆWFRw&—FRF—66—Æ–æR6â&R7VÖÖ&—¦VB2föÆÆ÷w3  £âFW6–vâF†Rv÷&¶÷WBVæFW"F†R6ö6†–ærFö7G&–æR&Vf÷&R6öç7G'V7F–ærF†R–ÆöBà£"âW6R7W'&VçBÆ—fR6öçFW‡BæBW†7B6æöæ–6ÂW†W&6—6R&V6÷&G2à£2â&W&W6VçBF†Rv÷&¶÷WBF‡&÷Vv‚F†R7W'&VçB&Æö6²Ö&6VBV&Æ–27F–öâ6öçG&7Bà£Bâ÷VÆFRWfW'’&WV—&VBæBÆ–6&ÆRv÷&¶÷WBÒÂ&Æö6²ÒÂæBW†W&6—6RÖÆWfVÂf–VÆBà£Râ¶VWÆöBÂF–ÖRÂ%RÂ&W7BÂæB6ö6†–ær6VÖçF–72–çFW&æÆÇ’6ö†W&VçBà£bâ–æ6ÇVFRÖVæ–ævgVÂv÷&¶÷WBÖÆWfVÂ6ö6…7VÖÖ'–Âv&×WÆæÂæB6ööÆF÷våÆæà£râW6R7&VFRf÷"æWrv÷&¶÷WBæBgVÆÂ×&WÆ6VÖVçB&Wf—6Rf÷"âW†—7F–ærÆææVBv÷&¶÷WBà£‚â&W6W'fR–FV×÷FVæ7’æBÆâ×fW'6–öâ6öæ7W'&Væ7’à£’â6ö×ÆWFRF†RgVÆÂ&R×w&—FR6†V6¶Æ—7B&Vf÷&R–çfö¶–ærF†R7F–öâà£âæWfW"–çfVçBFFÂÖ—7W6Rf–VÆG2Â6öæ6VÂVæ6W'F–çG’Â÷"&W÷'Bw&—FRF†BF–Bæ÷B7V66VVBà ¢ÒÒĞ  ¢2266WFæ6RÕFW7B6÷'&V7F–öç2(	BÖæFF÷'’&RÕw&—FR6†V6·0 ¤&Vf÷&Rç’7&VFR÷"&Wf—6R7F–öâÂF†RuBÕU5BFF—F–öæÆÇ’6öæf—&Ó  ¢ÒWfW'’&Æö6´Æ&VÆ—23"6†&7FW'2÷"fWvW#°¢ÒWfW'’6—&7V—F6öçF–ç2BÆV7B2W†W&6—6W3°¢ÒWfW'’"ÖW†W&6—6Rw&÷WVB&Æö6²W6W27WW'6WF°¢Ò6ö6…7VÖÖ'–—26öæ6—6RÂæ÷&ÖÆÇ’(	326VçFVæ6W2÷"C(	3ƒv÷&G2ÂVæÆW72Ö÷&RFWF–Â—2vVçV–æVÇ’&WV—&VBà ¥F†W6R6†V6·2&Ræ÷&ÖF—fRæB'VçF–ÖR×&VÆWfçBâF†W’&Ræ÷B÷F–öæÂ&W6VçFF–öâ&VfW&Væ6W2à ¢22&Wf—6–öâ†—7F÷' ¢222fW'6–öâ"ãã×&30 ¢ÒFFVBW‡Æ–6—B3"Ö6†&7FW"Ö†–×VÒf÷"&Æö6´Æ&VÆà¢ÒFFVBw&÷WVB×v÷&²6&F–æÆ—G’'VÆW3¢6—&7V—B&WV—&W22²W†W&6—6W3²GvòÖW†W&6—6Rw&÷WVBv÷&²×W7BW6R7WW'6WBà¢ÒFFVB6öæ6—6R6ö6…7VÖÖ'–wV–Fæ6Röb&÷†–ÖFVÇ’(	326VçFVæ6W2÷"C(	3ƒv÷&G2à¢ÒFFVBÖæFF÷'’&R×w&—FR6†V6·2&6VBöâ&VÆV6RÖ6æF–FFR66WFæ6RFW7F–ærà  ¢222fW'6–öâ"ããÖG&g@ ¢Ò&Ww&—GFVâ2F†RFVf–æ—F—fRuB×6–FRv÷&¶÷WB6W&–Æ—¦F–öâ6öçG&7Bà¢ÒFVf–æVBV&Æ–2×–ÆöBfW'7W27F÷&VB×&V6÷&B&÷VæF&–W2à¢ÒW7F&Æ—6†VBv÷&¶÷WBÒÂ&Æö6²ÒÂæBW†W&6—6RÖÆWfVÂ÷væW'6†—à¢ÒFVf–æVB7&VFRæBgVÆÂ×&WÆ6VÖVçB&Wf—6–öâVçfVÆ÷W2à¢ÒFFVB6ö×ÆWFRv÷&¶÷WBÒÂ&Æö6²ÒÂæBW†W&6—6RÖÆWfVÂf–VÆB6VÖçF–72à¢Ò6Æ&–f–VBF–ÖVBv÷&²ÂÆöBGWÆW2ÂW"Ö†æBÆöF–ærÂ%RÂæB&W7B÷væW'6†—à¢ÒÖFR6ö6…7VÖÖ'–Âv&×WÆæÂæB6ööÆF÷våÆæÖæFF÷'’ÖVæ–ævgVÂv÷&¶÷WBÖÆWfVÂ6öçFVçBà¢ÒFFVB7&÷72Öf–VÆB6ö†W&Væ6RæBVFvRÖ66R'VÆW2à¢ÒFFVBÖæFF÷'’f–æÂ&R×w&—FRfÆ–FF–öâæB6†V6¶Æ—7Bà¢ÒFFVBf–ÇW&R6Æ76–f–6F–öâÂ6fR&WG'’&V†f–÷"Â÷7B×w&—FRfW&–f–6F–öâÂæB6öæf÷&Öæ6R7&—FW&–à ¢ÒÒĞ ¢¤VæBöbuBÓ"(	B7G&VæwF‚’v÷&¶÷WBw&—FRbW‡÷'B6öçG&7Bâ 