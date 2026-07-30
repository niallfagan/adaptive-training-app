# Issue #9 v0.8 Reference Input Authority and Manifest

## Purpose

This temporary reference package supplies the accepted v0.8 structured-protocol functional decision source and runnable visual reference for the fresh Issue #9 Codex planning and implementation lifecycle.

The reference branch is an immutable input shelf. It must not be merged, rebased into, or cherry-picked into the implementation branch. The implementation branch must start directly from the verified current `main`.

## Authority hierarchy

1. The current repository governance, the complete current body and accepted comments of GitHub Issue #9, and explicit current product-owner decisions govern the milestone outcome and boundaries.
2. `STRUCTURED_PROTOCOLS_UX_EXTENSION_V0_8.md` is the controlling functional and interaction-design source for the v0.8 Pause/Cancel model.
3. Structured Protocols UX Extension v0.7 remains controlling for every approved requirement not changed by v0.8, including the broader schema-4 prescription model, canonical validation, `coachingCues`, `exerciseNotes`, security, History, coaching context, GPT/OpenAPI, schema-3 compatibility, and acceptance requirements.
4. Where v0.8 conflicts with v0.7, v0.8 supersedes v0.7.
5. `structured-protocols-static-mockups-v0.8.html` is the current runnable visual reference for demonstrated layout, spatial relationships, and interaction intent. It does not override the functional decision sources.
6. The v0.6 HTML mockup is historical only. It must not be treated as an active implementation input where v0.8 differs.
7. Draft PR #18 is historical implementation evidence and a candidate source of reusable work. It is not design authority, the implementation baseline, or architecture that must be retained.

## Product-owner clarification: paused “I'm finished”

The product owner clarified on July 30, 2026:

- When the user selects **“I'm finished”** from the paused state, the user is affirming that all prescribed work up to the pause point was performed.
- The user is also affirming that the subsequent remaining rounds, intervals, steps, items, or segments will not be performed.
- This is a truthful **early partial result**, not completion as prescribed.
- It is not Cancel, Skip, or an unresolved state.
- It should resolve the protocol, release the active timer claim, preserve the timestamp-derived stopping position and any recorded actuals, and represent the unperformed remainder truthfully in History and coaching context.
- Codex owns the exact backend vocabulary and state-model implementation, but the product meaning above is fixed.

## Input classifications and disposition

| Path | Classification | Authority / use | Final disposition |
| --- | --- | --- | --- |
| `task-inputs/issue-9-v08/STRUCTURED_PROTOCOLS_UX_EXTENSION_V0_8.md` | Migration or decision source | Controlling v0.8 functional source | Reference only; must not appear in implementation diff unless a separately approved durable repository document is intentionally derived from it |
| `task-inputs/issue-9-v08/structured-protocols-static-mockups-v0.8.html` | Reference only | Runnable visual and interaction-intent reference | Must remain absent from implementation diff |
| `task-inputs/issue-9-v08/AUTHORITY_AND_MANIFEST.md` | Reference manifest | Establishes precedence, classification, integrity, and owner clarification | Must remain absent from implementation diff |

## Source integrity

The Markdown decision source is a faithful text-and-table transcription of the owner-supplied `Structured_Protocols_UX_Extension_v0.8.docx`.

Original source SHA-256:

- `Structured_Protocols_UX_Extension_v0.8.docx`: `cb168aac5d5c161fbab370c89f191f664f3114544db226bd4b6d8cbe5d86ab78`
- `structured-protocols-static-mockups-v0.8.html`: `552356cf1a05376b2f61f0abecc6ea185127f5ad79e8ccd36b6368f6bfac8c27`

Codex must fetch and inspect the final files from the pinned reference-branch head through GitHub before relying on them, and must report the final disposition of every input before implementation acceptance.
