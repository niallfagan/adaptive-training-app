# Validation responsibility matrix

**Status: Current — Reference**

Only high-risk rules are listed. “Final runtime authority” identifies the layer that actually accepts or rejects current production behavior, not the layer that first describes the rule.

| Rule | Origin | GPT | OpenAPI | Backend | Firestore rules | Frontend | Final runtime authority |
|---|---|---|---|---|---|---|---|
| Canonical exercise ID/name | Catalog + GPT-002 | Retrieves exact live pair | Carries fields | Cross-checks active canonical pair | Validates field shape only; no catalog lookup | Renders snapshots | Backend for Actions; rules for client shape |
| Location/equipment feasibility | GPT-002 + live context | Must check before write | Does not prove feasibility | Snapshots location; does not load `requiredEquipmentIds` for full enforcement | Validates stored equipment field shapes | Displays location/prescription | GPT pre-write; enforcement gap remains |
| Workout status | Lifecycle | Create/revise Planned only | Separate routes | Enforces create/revision boundary | Enforces client transitions/shapes | Exposes appropriate controls | Backend + deployed rules |
| `planVersion` | Revision contract | Refreshes and submits expected value | Revision envelope | Exact transactional compare/increment | Stores allowed shape | Displays/refreshes indirectly | Backend transaction |
| `blockLabel` | GPT-002/shared validator | Max 32 | Schema bound | Rejects length >32 with inclusive 32-character wording | Stores allowed field shape | Renders label | Backend validator |
| Coach summary/warm-up/cooldown | GPT-002 | Required non-empty current payload | Required by current schema | Required non-empty, bounded | Stores permitted shape | Renders workout-level text | Backend for Actions |
| Load tuple | GPT-002 | Chooses coherent value/unit/type | Carries tuple | Validates types/ranges/allowed semantics | Validates stored shape | Formats target/actual load | Backend; frontend presentation |
| Per-hand display | GPT-002 + formatter | Stores per-hand value | Carries `Per Hand` | Preserves tuple | Stores tuple | Renders `/hand` | Frontend display |
| Rest fields | GPT-002 | Assigns contextual semantics | Carries fields | Validates applicability/ranges | Stores allowed shapes | Uses explicit labels | Backend + frontend presentation |
| Create versus revise | Operating spec/GPT-002 | Obtains authorization and selects route | POST vs PUT | Creates new or fully replaces Planned plan | Stores resulting records | No GPT-write substitute | Backend |
| Idempotency | Write contract | Stable request ID; no blind retry | Request IDs | Receipt + payload hash conflict checks | Receipt shape/access | Reports errors | Backend transaction |
| Timestamps | Data model | Omits backend-owned timestamps | Excludes system fields | Writes server timestamps | Requires `request.time` for client fields where defined | Renders values | Backend/Firestore |
| Explicit user authorization | GPT operating lifecycle | Must obtain before write | Cannot represent conversational consent | Authenticates caller but cannot prove consent | Not applicable | Not the GPT interaction | GPT conversation + confirmed Action result |
| Schema-4 protocol prescription | Functional source + GPT-002 | Selects exact protocol fields and ownership | Discriminated schemas | Shared semantic/canonical validator | Direct mutation denied | Renders stored prescription | Backend for Actions |
| One active protocol clock | Structured runtime contract | Not applicable during execution | Not applicable | Transactional claim/attempt service | Direct mutation denied | Requests and renders state | Callable transaction |
| Protocol timing and pause | Structured runtime contract | Omits runtime state | Excludes runtime fields | Derives from timestamps and accumulated pauses | Direct mutation denied | Derives visible foreground view | Backend timestamps + shared derivation |
| Protocol result truthfulness | Structured runtime contract | Cannot prescribe actual result | Excludes result fields | Requires explicit resolve/skip category | Direct mutation denied | Presents explicit choices/history | Callable transaction |
| Manual protocol progression | Structured runtime contract | Cannot prescribe runtime outcome | Excludes runtime fields | Requires exact current position and compatible unit/exercise actuals | Direct mutation denied | Exposes Recorded/Missed/Skipped/Unrecorded and correction | Callable transaction |
| Early/exception boundary | Structured runtime contract | Not applicable | Excludes runtime fields | Freezes timestamp-derived boundary before resolution; paused finish is EarlyPartial | Direct mutation denied | Labels early finish truthfully | Callable transaction |
| AMRAP/ForTime aggregate | Structured runtime contract | Prescribes target only | Excludes actual aggregate | Requires an AMRAP round-count aggregate for as-planned resolution; derives ForTime finish | Direct mutation denied | Collects/renders protocol-specific result | Callable transaction |
| Exercise notes | Issue #9 field cleanup | Must omit | Excluded from prescription | Allows only In Progress per-exercise writes | Direct schema-4 mutation denied | Multi-select exception routing; immutable after close | Callable transaction |

Deployed validators and rules remain authoritative when this matrix becomes stale.
