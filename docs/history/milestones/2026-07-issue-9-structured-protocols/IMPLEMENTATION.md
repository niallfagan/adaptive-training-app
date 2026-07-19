# Issue #9 structured protocol implementation record

## Status

Implementation work is in progress on `codex/issue-9-structured-protocol-runner`. This record is deliberately not a deployment or operational closeout. Issue #9 remains open; deployment, live GPT configuration, operational acceptance, and production verification are pending.

## Initial implementation map

Schema-4 block prescriptions are represented by a discriminated `BlockProtocol` union. A block owns the protocol; exercises retain canonical identity, ordered targets, `coachingCues`, and user-owned `exerciseNotes`. The runner derives its view from meaningful timestamps and accumulated pause time, never from per-second persisted events. Clock-owning protocols reach `ReviewRequired`, rather than completion, at their final boundary.

The core validates cardinality, ordered exercises, preset agreement, fixed set protocols, and clock nesting. It intentionally keeps ordinary static rest outside the protocol engine. The deterministic runner supports timestamp-derived RepeatingInterval and WorkRecovery phase reconstruction, including Tabata's final recovery.

## Current limitation

This initial committed layer is not a milestone closeout: Firestore persistence/callables/rules, import/revision integration, full Today/History workflow, governed GPT artifacts, and S01-S46 acceptance coverage must be completed before claiming implementation complete. No production state has changed.
