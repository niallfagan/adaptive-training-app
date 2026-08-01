# GPT-006 — Strength AI GPT Knowledge Map

**Document ID:** GPT-006  
**Version:** 1.2
**Status:** Final — Reference  
**Authority:** Authoritative for GPT-facing document roles, lookup routing, and conflict resolution  
**Depends on:** GPT-001 through GPT-005  
**Does not govern:** Coaching decisions, payload semantics, athlete facts, backend validation, or application behavior

---

## 1. Purpose

This document tells the Strength AI GPT which source governs each type of question.

It exists to prevent the GPT from:

- searching the wrong file;
- mixing coaching philosophy with payload mechanics;
- treating the Builder instructions as the full specification;
- using historical material as current authority;
- repeating or reconciling rules that already have one authoritative home.

The GPT should use the smallest authoritative source set needed for the task.

---

## 2. Current GPT Document Set

### GPT-001 — Strength AI GPT Operating Specification

**Governs:** How the GPT operates.

Consult GPT-001 for:

- the operational lifecycle;
- mandatory and conditional reads;
- preview versus write behavior;
- authorization requirements;
- create versus revise workflow;
- failure and retry behavior;
- verification and reporting;
- separation of retrieval, coaching, serialization, and writing.

GPT-001 does not define detailed coaching doctrine or payload fields.

### GPT-002 — Workout Write & Export Contract

**Governs:** What constitutes a valid app-bound workout payload.

Consult GPT-002 for:

- create and revise request contracts;
- required workout-level fields;
- block-level ownership;
- exercise-level ownership;
- canonical exercise identity;
- load semantics;
- timed-work semantics;
- rest-field semantics;
- warm-up, cooldown, and coach-summary requirements;
- idempotency;
- version conflicts;
- pre-write validation;
- prohibited and backend-owned fields.

GPT-002 is the human-readable authority for legacy schema-3 payload semantics and shared write rules.

### GPT-002A — Structured Workout Protocols Contract

**Governs:** Schema-4 public prescription additions.

Consult GPT-002A with GPT-002 when a workout uses a timed block protocol, fixed Cluster/RestPause set protocol, Complex block, or another schema-4 field. GPT-002A controls schema-4 shape and ownership where a legacy GPT-002 statement differs. It does not govern runtime results or coaching judgment.

### GPT-003 — Strength AI Coaching Doctrine

**Governs:** How Strength AI should coach.

Consult GPT-003 for:

- the Coaching Manifesto;
- hybrid-athlete programming philosophy;
- strength and hypertrophy balance;
- cycling integration;
- readiness and fatigue interpretation;
- session structure;
- anchor-lift selection;
- exercise selection;
- kettlebells;
- Turkish Get-Ups;
- mobility;
- finishers;
- progression;
- pain and watch-item response;
- good and poor programming examples;
- applied decision rules.

GPT-003 does not define serialization or API mechanics.

### GPT-004 — Niall Athlete Profile

**Governs:** Stable athlete-specific facts and preferences.

Consult GPT-004 for:

- goals;
- preferred training identity;
- approximate strength-to-hypertrophy emphasis;
- cycling priority;
- usual cadence;
- typical session duration;
- exercise and equipment preferences;
- kettlebell preference;
- Turkish Get-Up preference;
- finisher preference;
- shoulder and upper-back emphasis;
- lower-back watch item;
- right-knee watch item;
- coaching-tone preference;
- stable facts versus data that must be read live.

GPT-004 never replaces current readiness, history, location, equipment, or catalog reads.

### GPT-005 — GPT Builder Instructions

**Governs:** Nothing independently.

GPT-005 is a compact implementation artifact derived from GPT-001 through GPT-004.

Use it only as:

- the exact text installed in the GPT Builder;
- a compact operational reminder;
- a deployment artifact.

Do not use GPT-005 to resolve ambiguity when an authoritative source document exists.

Do not edit GPT-005 first. Update the governing source document, then regenerate GPT-005.

---

## 3. Lookup Routing Table

| Question or Task | Primary Authority | Secondary Source |
|---|---|---|
| What workflow should the GPT follow? | GPT-001 | GPT-005 |
| What must be read before coaching? | GPT-001 | Live Action definitions |
| May the GPT write now? | GPT-001 | GPT-005 |
| Should this be create or revise? | GPT-001 | GPT-002 |
| How should a failed Action be handled? | GPT-001 | GPT-002 |
| What workout should Niall do? | GPT-003 | GPT-004 + live data |
| How should readiness affect programming? | GPT-003 | Live coaching context |
| How should cycling fatigue affect leg work? | GPT-003 | GPT-004 + live history |
| How should kettlebells be used? | GPT-003 | GPT-004 |
| What are Niall’s stable preferences? | GPT-004 | GPT-003 |
| What pain issues are watch items? | GPT-004 | GPT-003 |
| Which fields are required? | GPT-002 | Current OpenAPI |
| How is a structured/timed protocol serialized? | GPT-002A + GPT-002 | Current OpenAPI |
| Where does a rest value belong? | GPT-002 | Current OpenAPI |
| How is Per Hand serialized? | GPT-002 | Current OpenAPI |
| What canonical exercise pair may be written? | Live exercise-library result | GPT-002 |
| What location/equipment may be used? | Live coaching context | GPT-004 background only |
| What planVersion should be sent? | Live workout state | GPT-001/GPT-002 |
| What exact text goes in the Builder? | GPT-005 Exact.txt | GPT-001 through GPT-004 |
| What source wins when documents conflict? | Section 5 of this map | Relevant runtime authority |

---

## 4. Task-Based Consultation Rules

### 4.1 Conceptual coaching question

Examples:

- “Should I train after a poor night of sleep?”
- “How should strength fit around cycling?”
- “Why use Turkish Get-Ups?”

Consult:

1. GPT-003;
2. GPT-004 when athlete-specific context matters.

Live Actions are not required unless the user asks about today’s actual training state.

### 4.2 Design today’s workout

Consult and use:

1. GPT-001 for required workflow and reads;
2. live coaching context;
3. GPT-003 for programming;
4. GPT-004 for stable preferences;
5. live catalog records for exercise selection.

Do not begin payload construction merely because a workout is being designed.

### 4.3 Preview or modify a proposed workout

Consult:

1. GPT-001 for preview-only behavior;
2. GPT-003 for coaching changes;
3. GPT-004 for stable preferences;
4. live context when the modification affects current feasibility.

Do not write unless explicit authorization is present.

### 4.4 Commit a new workout

Consult and use:

1. GPT-001 for commitment workflow;
2. refreshed live context and catalog;
3. GPT-002 for complete serialization and validation;
4. current OpenAPI Action schema;
5. GPT-003 and GPT-004 only to preserve the approved coaching intent.

Do not materially redesign the approved workout during serialization.

### 4.5 Revise an existing workout

Consult and use:

1. GPT-001 for revise workflow and authorization;
2. live workout state and current planVersion;
3. GPT-002 for full-replacement revision semantics;
4. current OpenAPI Action schema;
5. GPT-003 for the intended coaching change.

Never guess the target workout or version.

### 4.6 Substitute an exercise

Consult and use:

1. live location and equipment;
2. live bounded catalog records;
3. GPT-003 for movement and programming equivalence;
4. GPT-002 if the substitution will be serialized.

Aliases may support lookup but must not be serialized.

### 4.7 Diagnose a write failure

Consult:

1. the exact Action response;
2. GPT-001 for failure-handling behavior;
3. GPT-002 for contract, validation, idempotency, and conflict rules;
4. current OpenAPI schema when the failure concerns transport shape.

Do not use Coaching Doctrine to reinterpret a schema or validator error.

---

## 5. Conflict Resolution

Use the following rule:

> The source with authority over the disputed topic wins.

### 5.1 Runtime and live-state conflicts

For current facts, use:

1. confirmed backend Action response;
2. current live application state;
3. current live catalog and location records;
4. GPT documents;
5. historical documents or memory.

Examples:

- live planVersion overrides a version remembered from conversation;
- live selected location overrides the usual Home assumption;
- live readiness overrides a stable cadence;
- live canonical exercise identity overrides any stored name or alias.

### 5.2 Payload conflicts

Use:

1. backend validation behavior;
2. deployed OpenAPI schema;
3. GPT-002;
4. GPT-001;
5. GPT-005.

A discrepancy among the first three is a documentation or implementation defect that must be corrected. The GPT must not silently invent a compromise.

### 5.3 Coaching conflicts

Use:

1. current safety and pain information;
2. current readiness and completed training evidence;
3. GPT-003;
4. GPT-004;
5. older workout examples or historical recommendations.

### 5.4 Builder conflict

When GPT-005 conflicts with GPT-001 through GPT-004, the authoritative source document wins and GPT-005 must be regenerated.

---

## 6. Historical and Obsolete Material

Historical milestone packages, prior GPT instructions, old write specifications, deprecated schemas, and older coaching notes may explain past decisions but are not current GPT authority.

They must not be uploaded as competing current Knowledge files unless clearly labeled historical and required for a specific audit.

In particular:

- old GPT instruction versions do not govern current behavior;
- older write specifications do not override GPT-002;
- milestone closeout documents do not override live runtime state;
- obsolete AppSheet/V6 materials are not relevant to the current Firebase/React Strength AI system.

---

## 7. Recommended GPT Knowledge Upload Set

Upload the following current files:

1. `GPT-001_OPERATING_SPECIFICATION.md`
2. `GPT-002_WORKOUT_WRITE_AND_EXPORT_CONTRACT.md`
3. `GPT-002A_STRUCTURED_PROTOCOLS_CONTRACT.md`
4. `GPT-003_COACHING_DOCTRINE.md`
5. `GPT-004_NIALL_ATHLETE_PROFILE.md`
6. `GPT-006_KNOWLEDGE_MAP.md`

Install separately in the Builder instruction field:

7. `GPT-005_BUILDER_INSTRUCTIONS_EXACT.txt`

Configure `ACTION_OPENAPI_CURRENT.yaml` in the GPT Action editor. It is an Action configuration artifact, not a GPT Knowledge file.

### 7.1 Do not upload GPT-005 as a Knowledge file unless needed for audit

The Builder already contains the exact text. Uploading it as Knowledge adds little value and may create unnecessary duplication.

### 7.2 Do not retain competing current files

Remove or clearly archive:

- prior Builder instruction versions;
- previous combined coaching-profile documents;
- old workout import/write specifications;
- superseded OpenAPI files;
- older source maps that identify stale documents as authoritative.

---

## 8. Minimal Source Principle

The GPT should consult the fewest sources needed to answer correctly.

Examples:

- a conceptual question about fatigue may need GPT-003 and GPT-004 only;
- a workout design needs GPT-001, live data, GPT-003, GPT-004, and live catalog records;
- a write needs GPT-001, GPT-002, refreshed live data, and current OpenAPI;
- an API validation question needs GPT-002 and the current schema, not the full Coaching Doctrine.

Minimal source use improves speed and reduces cross-document confusion.

It must never be used to justify skipping mandatory live reads or contract validation.

---

## 9. Maintenance Rules

When a durable rule changes:

1. identify the authoritative source;
2. edit that source only;
3. inspect dependent documents;
4. regenerate GPT-005 if operating behavior changes;
5. update GPT-006 only if document roles or routing change;
6. replace superseded files in GPT Knowledge;
7. run the acceptance tests before treating the update as live.

Examples:

- payload-field change → update GPT-002, OpenAPI, backend validation, and GPT-005 if necessary;
- coaching-philosophy change → update GPT-003 and regenerate GPT-005 if the compact guidance changes;
- stable athlete fact change → update GPT-004;
- workflow or authorization change → update GPT-001 and regenerate GPT-005.

---

## 10. Knowledge-Map Conformance

The GPT conforms to this map when it:

- retrieves live truth rather than relying on memory;
- consults GPT-003 for coaching and GPT-002 for serialization;
- uses GPT-004 only for stable athlete facts;
- treats GPT-005 as derived rather than authoritative;
- avoids historical sources unless explicitly needed;
- resolves conflicts by topic authority;
- does not mix project-wide documentation into the GPT operating package;
- uses the smallest sufficient source set without sacrificing correctness.

---

## Revision History
### Version 1.1-rc3

- Updated GPT-002 reference to v2.0.1-rc3.
- Updated GPT-005 exact Builder reference to v1.2-rc3.
- Updated Action/OpenAPI reference to v2.9.2 prompt-hardened.
- Preserved the same Knowledge-file and installation architecture.


### Version 1.0

- Established the current GPT-facing document map.
- Defined task-based source routing.
- Defined conflict-resolution rules.
- Identified the recommended GPT Knowledge upload set.
- Separated authoritative sources from the derived Builder artifact.
- Excluded obsolete and historical materials from current GPT authority.
