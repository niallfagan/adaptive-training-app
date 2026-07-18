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
6. All c$z{-jםVB6W7666v2WW&66R7V6f2BFW2B&W6Rv&WBWfV2&WVW7BB2&W6VBVVRFFRv6W&FB6'&V7Fǒ66VBV7W'FVB"&6VBvVBfVG2&R6VFVBFRB6f&2FFR7W'&VB7F66VFRB&W&W6VG2FRW7Bv&WBFRW6W"&fVBࠥFR7FU5BB&R6VBVFWfW'Ɩ6&RFV76W2ࠢР22bw&FRfW&R676f6FB&V6fW'222bvVW&'VPfVB7F6FW2BWF&R&ƖB&WG&W26VBBFVw&FF"fVFb&W6VVBFFࠥFRuBU5B676gFRfW&RFWFW&֖RvWFW"&V6fW'26fRB&W6W'fRFRW6W"w2&fVB66rFVBࠢ222b"fW&R676W02222b"G&7'B"G&6VB6W'f6RfW&PWW26VFRFV&'WGv&fW&RvFWvFVWB"Vf&R6W'f6RvW&RFR&WVW7BWF6R2BvࠥFRuB4TCFWFW&֖RvWFW"FR&W76R&fW2FBw&FR67W'&VC"&WFFR6R&WVW7BBf"W7B&WG'bFR6Rv6W&F㰣2fBvVW&FrWr&WVW7BBW&Vǒ&V6W6RFRf'7B&W76Rv2V6W'F㰣B&WG'ǒvVFRFW&f6RBFVFV7&Vf"RFR&WG'6fRࠤbw&FRWF6R&V2V6W'FFRuB4TB&R&VB7W'&VB7FFR&Vf&RGFVFrFW"w&FRࠢ2222b""WFVF6F"Ff&WF&FfW&PFRuBU5BBFW"FRv&WBBFv&&VBWFVF6FW6W"66VB"Ff&WfVW&֗76fW&W2ࠤB4TB&W'BFRfW&Rǒ6DuBvVW&FVB6f&F"r6G&2Ff&&Vf"B2B&W6fVB'vVVrFRw&FR6G&7Bࠢ2222b"266V"GRfƖFFfW&PFRuBU5BFVFgFR&VV7FVBfVB"7G'V7GW&R6&RBvFFR7W'&VB66VBF26G&7B6'&V7BFRB&W'VffƖFFB&WG'ǒbFR6'&V7FFW2BFW&ǒFW"FR&fVBv&WBࠤbFR6'&V7FFW&ǒ6vW2FRv&WBFR&Wf6VB4TB&R&W6VFVBFFRW6W"&Vf&Rw&Frࠢ2222b"B6VF2fƖFFfW&PWW26VFR6WFRBGWW266FVFG֗6F6fƖB&W7B6VF72"&WV&VBVvgVFWB&Vr'6VBࠥFRuBU5B6'&V7BFRVFW&ǖr6VF2FVfV7B&FW"FW&Vǒ6F6grfVB&W6V6RࠤBU5BC6W'B&&G&'6VFW"FWC6vRBFW&vFWB66rW7Ff6F㰢7V'7FGWFRFffW&VBWW&66RvFWBfƖFFrBvVFW&&W6VFrFR6vS&VfR&WV&VB6FVBFRFRB6W"ࠢ2222b"R6Fr"WVVB6fƖ7@FRuBU5B&R&VBFR&VWfB6Fr&V6&B"ƗfR6F6FWBࠤB6VV7BfƖB7V'7FGWFRvVFr6&W6W'fW2FR&fVB6W76W'6RFW&7V'7FGWF4TB&RF666VBFFRW6W"B&Wf6VBv&WB4TB&R&W6VFVBvVFR7V'7FGWF6vW2FR6&7FW"bFR6W76ࠢ2222b"b7FfRv&WB"6RF6fƖ7@FRuBU5BB6VFǒ7&VFRGWƖ6FR"fW'w&FRW7Frv&WBࠤB4TBWFR6fƖ7BBW6R&Wf6ǒvVFRW6W"w2FVBBFRF&vWBv&WB7W'B&Wf6ࠢ2222b"r&Wf6fW'66fƖ7@fW'66fƖ7BV2FRF&vWBv&WB6vVBgFW"FRuB7B&VBBࠥFRuBU5C7FFRfVB&Wf66WVV6S"&WG&WfRFRFW7Bv&WBBfW'6㰣2&V66RFRFVFVB6vRv7BFRFW7B㰣B&V'VBFR6WFR&W6VVBCR'F&VWvVBWF&Fb&V66ƖFFW&ǒ6vW2vBFRW6W"&WfW6ǒ&fVCbW6RWrv6&Wf6&WVW7BvVFRB2FW&ǒ6vVBࠥFRuBU5BBfW'w&FRFRFW7Bv&WB'wVW76rWrfW'6V&W"ࠢ2222b"V7W'FVBW&FࠤbFRW6W"w2&WVW7FVBWF6R6B&R&W&W6VFVBF&VvFR7W'&VB7&VFR"&Wf6R6G&7BFRuBU5B66&FW"F֗7W6RfVG2"ǒFBFRV7W'FVBWFF67W'&VBࠢ222b26fR&WG''VP&WG'26fRǒvVbFRfvr&RG'VSFRfW&R2VFW'7FCFRB&V26VF6ǒ6'&V7CFRv6W&F&V2FR6S&WVW7BԔBFƖr&W6W'fW2FVFV77W'&VB7FFR2BFRFRB7FSFR&WG'FW2B'72W6W""Ff&WF&F&WV&VVBࠢ222bB&WG'Ɩ֗@FRuB4TBR&RFR6'&V7FVB&WG'f"FWFW&֖7F2fƖFFW'&"VW727V'6WVVB&W76R&WfV2F7F7BWvǒ7F&R77VRࠥ&WVFVB&ƖB&WG&W2&R&&FVBࠢ222bRfW&R&W'FpvVw&FR6B&R6WFVBFRuB4TB&W'CvWFW"7&VF"&Wf6v2GFVFVCFRVvgVfW&R6FVv'vWFW"v&WBfR&VVw&GFV㰢vB6'&V7FfR7FW2&WV&VCvWFW"FR&6VBv&WB&V2f&Rf"FW"w&FRࠤBU5BBf6Vǒ&W'B7V66W72ࠢР22r7Bw&FRfW&f6FB&W'Fp222rfW&f6F&V7FfPgFW"7F&W'G27V66W72FRuB4TBfW&gFR&WGW&VB&W7VB7Vff6VFǒFW7F&Ɨ6FBFRFVFVBW&F6WFVBࠥfW&f6F2BWr66r6RB6f&2W'67FV6Rࠢ222r"7&VFRfW&f6Fࠤf"7V66W76gV7&VFRFRuB4TB7V7B&WGW&VBfVW27V637&VFVBv&WBFVFfW#'B&WVW7BFVFfW#&W7VFrv&WB7FGW37F&VBfW'6vV&WGW&VCWW&66R"&66VG2vV&WGW&VCv&w2"&ƗFW76vW2ࠥFRuBU5BG&VBFR&6VB&WGW&VBFVFfW"2WF&FFfRࠢ222r2&Wf6fW&f6Fࠤf"7V66W76gV&Wf6FRuB4TB7V7CF&vWBv&WBFVFfW#&Wf6&WVW7BFVFfW#&W7VFrfW'6㰢&WGW&VB7FGW3v&w2"&ƗFW76vW2ࠥFRuBU5BB6FB&Wf67V66VVFVBW&Vǒ&V6W6RFRBv26VBࠢ222rB&VB&6fW&f6FࠥvVFR7FFW&f6R&fFW2&VƖ&R&VBW&FBw&FRWF6R2&wVW2"W7V6ǒ'FBFRuB4TB&VB&6FRv&WBࠤB4TBBW&f&&WFR&VGVFB&VG2vVFRw&FR&W76R&VG&fFW26V"7V66W72BFRFFF6vVBFBVvgV6fFV6Rࠢ222rRW6W"f6r&W'@gFW"7V66W72FRuB4TB&W'B666VǓFBFRv&WBv27&VFVB"&Wf6VCFRv&WBSFR&W7VFrv&WBFVFfW"vVW6VgVðFRWrfW'6f"&Wf62vVW6VgVð&6VBv&rFBffV7G2FRFWFRࠥFR&W'B4TBBGVFRVF&R4BVW72FRW6W"&WVW7G2Bࠢ222rbƖVBWV7WF7FFP7&VFrVBv&WBFW2BVFRv&WB2&VV7F'FVB6WFVB"vvVBࠥFRuBU5BBǒFBWV7WF7FFR6vW267W'&VBVW726W&FR7W'FVBBWF&VBW&F7GVǒW&f&VBFVࠢР226G&7BfW'6r6F&ƗGB6vR6G&2226G&7BfW'6ࠥF2F7VVBW6W26VF27GRfW'6s"fW'66vW2V&Ɩ2BVr"G&GV6W2'&Vr6W&ƗF'VS֖"fW'6FG26F&RfVG27W'FVBfVW2"6&gr&FfR'VW3F6fW'66'&V7G2v&FrvFWB6vrFVFVB&Vf"ࠢ222"ƖvVB&WV&VV@FRfvr'Ff7G2U5B&RWBƖvVCF2v&WBw&FRbW'B6G&7CFR67BuB'VFW"7G'V7F2vW&RFW7V&RFF'w&FR&Vf#FR7W'&VB7FV66V&6VB&WVW7BfƖFF'2BG&6f&Fv3uB66WF6RFW7G2ࠤ'VR2B6fVǒFWVBW&Vǒ&V6W6RR'Ff7Bv2WFFVBࠢ2222'VFRG&g@b'VFR&Vf"27G&7FW"FF26G&7BFRuBU5B6F6gFR7G&7FW"'VFR6F&R&WV&VVBBFW'2U5BWFFRFR6G&7BࠤbF26G&7B&WV&W2fVB"&Vf"FRFWVB66V6B66WBFRuBU5BBfVBG&7'BV66FW'2U5B&V66RFR66VB&6VB&Vf&R&VǖrFRWr6G&7B'VRࠢ222B&6v&B6F&ƗG7F&6v&WG2B֖W7FRF7VVG2&VfV7BFW"6G&7G2FWU5BB&RW6VB2FVFW2f"Wrw&FW2vVFW6fƖ7BvFFR7W'&VB6G&7Bࠤ7W'&VB&Wf6&WVW7BU5BW6RFR7W'&VBV&Ɩ2&Wf66G&7BWfVvVFRF&vWBv&WB&vFVBVFW"FW"6G&7BVW72FR&6VBWƖ6Fǒ&WV&W2֖w&F7V6f2v&frࠢ222RfVBFW&V6FࠤV&Ɩ2fVBU5BB&R&VfVB"&WW'6VB67VǒࠤFW&V6F4TB6VFSWƖ6BFVFf6FbFRBfVB"fVS"FR&W6VVB&Vf#26F&ƗGW&BvVV6W76'BWFFVB66VfƖFF'27G'V7F2BFW7G3R7WW'6W76FRF26G&7Bࠢ222bWrfVB'VPWrfVB4TB&RFFVBǒvVG26VF2&W76&ƗG2B&VG&W&W6VFVB67W&FVǒ'W7FrfVBࠥFRFFFU5BFVfSvW#GS&WV&VFW73V&ƗGƖ6&ƗG6VF2&VF63fƖFF&Vf#7&VFRB&Wf6Ɩ6F2ࠢ222r6vR6G&66WF6PFW&w&FR6G&7B6vR26WFRǒvV㠠FRV&VF&R'VR2WƖ6BW&SFRV66VW&W76W2FR'VR27G&vǒ2FR66VW&֗G3&6VBfƖFFVf&6W27&F6FVw&G67G&G3'VFW"7G'V7F2FB6G&F7BFR'VS7&VFRB&Wf666WF6RFW7G2737FRuBvVFvRfW2FB6fƖ7BvFFRWr'VR&R&VfVB"6V&ǒ7WW'6VFVBࠢР226f&6RB66WF6R7&FW&222uB6f&6PuBw&FR6f&2FF26G&7BǒvVCW6W2FR6'&V7B7&VFR"&Wf6VfVS&W&W6VG2FR6WFR&fVBv&WCW6W2W7B66WW&66RFVFFW376v2WfW'fVRFFR6'&V7BvW#VFW2WfW'&WV&VBBƖ6&RfVCW6W2VW&֗76Bg&VRFWB6'&V7FǓ&W6W'fW2BGW&F%RB&W7B6VF73W6W2fƖB&WVW7BFVFGB&Wf667W'&V7fVW36F2V7W'FVB"&6VBvVBfVG376W2FR6WFR&Rw&FR6V6Ɨ7Bࠤ4fƖFGR2B6f&6Rࠢ222"7F66V6f&6PFR7F66V6f&2vVCW6W2FR7W'&VB7&VFRB&Wf6VfVW3&27G'V7GW&ǒ&WV&VBfVG22&WV&VCW6W26'&V7BGW2B7W'FVBfVW3FW2BW6R&6VBvVBfVG22uBWG3F7FwV6W2v&WB&6BWW&66RWfVvW'6FW2BFW67&&R&WV&VBfVG22Fࠢ2222&6VB6f&6P&6VBFƖr6f&2vVC&VV7G2f&VB"6VF6ǒfƖBw&FW3fW&fW266WW&66RFVFGVf&6W2FVFV7B&Wf667W'&V7&WfVG2V6fRGWƖ6F"7FRfW'w&FSFW&fW2&6VBvVBfVW2&FW"FG'W7FruBfVF㰢G&6f&266WFVBV&Ɩ2G2F7F&VB&V6&G2vFWB6vrFR&fVB66r&W67&FFW&ǒࠢ222B&WV&VB66WF6R66V&0FRuB6vR4TB&RFW7FVBv7BB֖VӠ7FF&B7G&vB6WB7G&VwFv&WC"v&WB6Fr7WW'6WC2v&WB6Fr6&7VB"f6W#BFVBv&vFV&VF&R&W2FWCR&GvVvBv&vFVBfVG3bGV&&V"WGFV&VW"ֆBFsrfƖB66W'fFfRB&W67&F㰣7&VFR&WVW7B&WVFVBvFFR6RFVFV7WgVv&WB&Wf6vF7W'&VBfW'6㰣7FR&Wf6&VV7FVB'fW'66fƖ7C֗6F6VBWW&66RBR#"֗76r667V'v&W"6Fv26WFRBGWSB6FWVVB6fƖ7CRV7W'FVBV&Ɩ2fVCb7FfR"6RFv&WB6fƖ7Bࠢ222R6G&7B7V66W727FF&@F26G&7B7V66VVG2vVFR7G&VwFuB6667FVFǒG&6f&vVƗG66VBv&WBFR6WFR6VF6ǒ67W&FRFVFVB'VFRfƖB&WVW7BvFWB&Vǖr66GFW&VB7F&6F7VVG2"V7FFVB77VF2ࠢР22#&FfR7V'FR6WFRw&FRF66ƖR6&R7V&VB2fw3FW6vFRv&WBVFW"FR66rF7G&R&Vf&R67G'V7FrFRB"W6R7W'&VBƗfR6FWBBW7B66WW&66R&V6&G22&W&W6VBFRv&WBF&VvFR7W'&VB&6&6VBV&Ɩ27F6G&7BBVFRWfW'&WV&VBBƖ6&Rv&WB&6BWW&66RWfVfVBRVWBFR%R&W7BB66r6VF72FW&ǒ6W&VBb6VFRVvgVv&WBWfV667V'v&WB6FvrW6R7&VFRf"Wrv&WBBgV&W6VVB&Wf6Rf"W7FrVBv&WBࣂ&W6W'fRFVFV7BfW'667W'&V7࣒6WFRFRgV&Rw&FR6V6Ɨ7B&Vf&RfrFR7FWfW"fVBFF֗7W6RfVG266VV6W'FG"&W'Bw&FRFBFBB7V66VVBࠢР2266WF6RFW7B6'&V7F2(	BFF'&Rw&FR6V60&Vf&R7&VFR"&Wf6R7FFRuBU5BFFFǒ6f&ӠWfW'&6&V23"6&7FW'2"fWvW#WfW'6&7VF6F2BV7B2WW&66W3WfW'"WW&66Rw&WVB&6W6W27WW'6WF667V'2666R&ǒ(	326VFV6W2"C(	3v&G2VW72&RFWF2vVVVǒ&WV&VBࠥFW6R6V62&R&FfRB'VFR&VWfBFW&RBF&W6VFF&VfW&V6W2ࠢ22&Wf67F'222fW'6"&30FFVBWƖ6B3"6&7FW"Vf"&6&VFFVBw&WVBv&6&FƗG'VW36&7VB&WV&W22WW&66W3GvWW&66Rw&WVBv&W7BW6R7WW'6WBFFVB666R667V'wVF6Rb&FVǒ(	326VFV6W2"C(	3v&G2FFVBFF'&Rw&FR6V62&6VB&VV6R6FFFR66WF6RFW7Frࠠ222fW'6"G&g@&Ww&GFV2FRFVfFfRuB6FRv&WB6W&ƗF6G&7BFVfVBV&Ɩ2BfW'7W27F&VB&V6&B&VF&W2W7F&Ɨ6VBv&WB&6BWW&66RWfVvW'6FVfVB7&VFRBgV&W6VVB&Wf6VfVW2FFVB6WFRv&WB&6BWW&66RWfVfVB6VF726&fVBFVBv&BGWW2W"ֆBFr%RB&W7BvW'6FR667V'v&WB6FvFF'VvgVv&WBWfV6FVBFFVB7&72fVB6W&V6RBVFvR66R'VW2FFVBFF'f&Rw&FRfƖFFB6V6Ɨ7BFFVBfW&R676f6F6fR&WG'&Vf"7Bw&FRfW&f6FB6f&6R7&FW&ࠢРVBbuB"(	B7G&VwFv&WBw&FRbW'B6G&7B
## Schema 4.0 addendum — timed and structured workout protocols

Implementation status: complete; deployment and live Custom GPT configuration pending.

Schema 4.0 replaces active exercise-level `displayedTechniqueCue` and `sessionCoaching` with exactly one GPT-authored `coachingCues` string. The field is required, nonempty, read-only to the athlete, and may contain short technique and execution lines. GPT-authored payloads MUST NOT include `displayedTechniqueCue`, `sessionCoaching`, `legacyCoachNotes`, `exerciseNotes`, set-level `notes`, or set-level `substitutionNotes`.

Schema 4.0 supports explicit `protocol` objects for `RepeatingInterval`, `WorkRecovery`, `AMRAP`, `ForTime`, `FixedRounds`, `Ladder`, and `Chipper`; `Complex` is supported as a block type requiring a `FixedRounds` protocol. Schema 4.0 supports fixed set methods `Cluster` and `RestPause`. Protocol payloads must include ordered units and, where required, ordered segments, positive durations/counts, and may not include runtime timer state. Omitted protocols normalize to `null` for ordinary workout behavior.

The app owns `exerciseNotes` as user-authored per-exercise feedback. It defaults to an empty string, may be edited only while the workout is In Progress, appears in History and coaching context as athlete feedback, and must never be supplied or overwritten by the GPT.
(	326VçFVæ6W2÷"C(	3ƒv÷&G2ÂVæÆW72Ö÷&RFWF–Â—2vVçV–æVÇ’&WV—&VBà ¥F†W6R6†V6·2&Ræ÷&ÖF—fRæB'VçF–ÖR×&VÆWfçBâF†W’&Ræ÷B÷F–öæÂ&W6VçFF–öâ&VfW&Væ6W2à ¢22&Wf—6–öâ†—7F÷' ¢222fW'6–öâ"ãã×&30 ¢ÒFFVBW‡Æ–6—B3"Ö6†&7FW"Ö†–×VÒf÷"&Æö6´Æ&VÆà¢ÒFFVBw&÷WVB×v÷&²6&F–æÆ—G’'VÆW3¢6—&7V—B&WV—&W22²W†W&6—6W3²GvòÖW†W&6—6Rw&÷WVBv÷&²×W7BW6R7WW'6WBà¢ÒFFVB6öæ6—6R6ö6…7VÖÖ'–wV–Fæ6Röb&÷†–ÖFVÇ’(	326VçFVæ6W2÷"C(	3ƒv÷&G2à¢ÒFFVBÖæFF÷'’&R×w&—FR6†V6·2&6VBöâ&VÆV6RÖ6æF–FFR66WFæ6RFW7F–ærà  ¢222fW'6–öâ"ããÖG&g@ ¢Ò&Ww&—GFVâ2F†RFVf–æ—F—fRuB×6–FRv÷&¶÷WB6W&–Æ—¦F–öâ6öçG&7Bà¢ÒFVf–æVBV&Æ–2×–ÆöBfW'7W27F÷&VB×&V6÷&B&÷VæF&–W2à¢ÒW7F&Æ—6†VBv÷&¶÷WBÒÂ&Æö6²ÒÂæBW†W&6—6RÖÆWfVÂ÷væW'6†—à¢ÒFVf–æVB7&VFRæBgVÆÂ×&WÆ6VÖVçB&Wf—6–öâVçfVÆ÷W2à¢ÒFFVB6ö×ÆWFRv÷&¶÷WBÒÂ&Æö6²ÒÂæBW†W&6—6RÖÆWfVÂf–VÆB6VÖçF–72à¢Ò6Æ&–f–VBF–ÖVBv÷&²ÂÆöBGWÆW2ÂW"Ö†æBÆöF–ærÂ%RÂæB&W7B÷væW'6†—à¢ÒÖFR6ö6…7VÖÖ'–Âv&×WÆæÂæB6ööÆF÷våÆæÖæFF÷'’ÖVæ–ævgVÂv÷&¶÷WBÖÆWfVÂ6öçFVçBà¢ÒFFVB7&÷72Öf–VÆB6ö†W&Væ6RæBVFvRÖ66R'VÆW2à¢ÒFFVBÖæFF÷'’f–æÂ&R×w&—FRfÆ–FF–öâæB6†V6¶Æ—7Bà¢ÒFFVBf–ÇW&R6Æ76–f–6F–öâÂ6fR&WG'’&V†f–÷"Â÷7B×w&—FRfW&–f–6F–öâÂæB6öæf÷&Öæ6R7&—FW&–à ¢ÒÒÐ ¢¤VæBöbuBÓ"(	B7G&VæwF‚’v÷&¶÷WBw&—FRbW‡÷'B6öçG&7Bâ 