# Workflow patterns

**Status: Non-controlling derivative/reference.** This guide explains a suggested model. The receiving repository's adopted owner policy decides actual permissions.

## Verified start

Before repository-writing work, establish the intended repository identity, actual default branch, required base commit, clean working-tree scope and authority. Fetch current remote state and compare the local base, tracking ref and authenticated hosting-service branch SHA. A tracking ref alone is not an independent hosting-service verification. Record the exact base used; do not reuse a remembered SHA as “current.”

If the default branch is clean and strictly behind the independently verified remote, a fast-forward-only update is a safe normalization when allowed by the receiver's policy. Recheck identity, HEAD, ancestry and cleanliness afterward. Dirty state, local-only commits, divergence, mismatching SHAs or uncertain identity need resolution before edits. Do not silently stash, reset, rebase, force-update or discard user work to manufacture a clean baseline.

Create a dedicated branch directly from the verified base. Recheck the diff before publication. For continuing unmerged work, use its existing branch and PR when the baseline and scope remain valid. After merge, verify the new base and create a new corrective branch; never continue writing on the merged branch by habit. A new chat is useful only when continuity or environment constraints require it; it is not a substitute for baseline checks.

For a genuinely empty repository, no existing main SHA can be verified. Confirm the owner-authorized repository and default-branch choice, remote emptiness and clean local state. Record the absence of a baseline, then establish the initial commit through the host's supported initialization path under explicit bootstrap authority. Do not fake a SHA or weaken verification for an existing repository merely to fit this exception. If authentication is unavailable, distinguish a limited read-only investigation from blocked private-repository writing; do not request a second credential when an installed authorized integration can perform the check.

## Authority and work classification

Classify significance independently from authorization. A **patch** restores intended behavior; an **enhancement** adds meaningful capability; a **milestone** establishes an important release, migration, architecture or governance boundary. A one-line ownership change can be high risk; a large prose change may require no runtime testing. Classification scales proof and closeout, not permissions by itself.

The suggested lean default is an ordinary clear task authorizing bounded implementation, with substantial or ambiguous work requiring an agreed outcome and plan first. The receiver can choose another threshold. Once launched, Codex owns routine technical choices, failed-check diagnosis, corrections, proportionate tests, documentation and publication without repeated owner checkpoints. Escalate unresolved product choices, scope expansion, separately controlled actions or real capability blockers.

The source repository deliberately requires a canonical launch for every patch and supports named live-iteration grants. Those are Strength AI choices, not the kit default. Do not import its phrases or assume a task class authorizes production.

## Publication and review

Maintain one branch and one Draft PR for an unmerged workstream. Commit intentional changes and publish a checkpoint before long or risky validation when practical; label unfinished validation plainly. Before any push or PR update, check required-base ancestry, exact file/diff scope, absence of unrelated or already-merged work and relevant proof.

GitHub or the selected host is authoritative for published identity. Confirm PR number/URL, base, head SHA, draft state and actual changed files; a local branch name, commit command or attempted push is not enough. Use existing authenticated integrations for supported operations and route only the missing capability elsewhere. Handoffs name actor, action, authority, target and expected evidence; the owner should not be a routine evidence courier.

For consequential work, review the actual published candidate and its acceptance evidence independently. Corrections remain in the valid task/branch/PR without a new launch. A head change invalidates an exact-head acceptance claim: review the changed state and repeat relevant proof. Self-review is useful but must be identified as self-review.

Merge requires the adopted owner authority. Immediately before an authorized merge, reverify target PR/base/head, required checks, review/thread state, mergeability and diff scope. Use a merge operation that rejects a changed head through an expected-head guard. If that guard is unavailable, route to a capable approved path or stop. Verify the resulting commit and base afterward. Choose the receiver's merge method explicitly; Strength AI's squash-only method is not required by this kit.

## Truthful completion states

These terms preserve distinct evidence facts; select only those relevant to the project and name the authority for transitions.

| State | Evidence needed | Does not prove |
|---|---|---|
| Implementation candidate | Authorized scope implemented, proportionate proof, needed docs, confirmed Draft PR and disclosed gaps | Independent acceptance, merge, release or final completion |
| Implementation accepted | Required reviewer accepted the exact candidate revision | Merge authority or deployment; use “for first live release” only if applicable |
| Repository accepted | Applicable approval and verified merge | What is currently running or whether users accepted it |
| Live result candidate | Verified cumulative deployed identity, scoped behavior and test-data disposition | Owner completion acceptance |
| Operationally closed | Required reviews, owner acceptance, truthful docs and durable follow-up; release/cleanup proof if applicable | Any later production authority |

For non-live work, skip live states and inspection of unchanged applications. The owner can accept the implementation and close the task together after applicable repository decisions. “No deployment required” differs from “deployment pending” and “deployment not authorized.” Name the actual disposition.

Evidence is chronological. A check before a correction proves only the earlier revision. Record final-head verification in the PR, an external handoff or a later acceptance record; a file cannot contain the hash of its own final commit without changing that hash.

## Reference inputs

Use temporary reference transport only when needed. Pin the reference revision and exact paths; classify each input as reference only, decision/migration source or intended durable artifact; state which source governs behavior versus demonstrated appearance. Validate the consumer-facing package, not just the producer's local copy. Native text, binaries and manifests should stay faithful to what the consumer needs; screenshots do not automatically replace a richer approved source.

Create the implementation branch from its verified implementation base, not the reference branch. Retrieve needed files without merging, rebasing or cherry-picking reference ancestry. Translate approved decisions into the proper current sources; do not copy a whole decision document as a second authority. Before publication check ancestry, unexpected input paths and every input's disposition. Reference-branch deletion needs its own authority. No reference material may carry credentials, real user records or private session evidence.

## Production is an optional extension

Stage 3 needs a real operations/security guide, implemented isolation, target verification, least privilege and a credible recovery path. [PRODUCTION.md.template](templates/PRODUCTION.md.template) is a drafting form, not a runnable deployment configuration. A deployment trigger, auth provider, emulator technology, runtime version, exact test marker or particular browser route must be selected and validated in the destination.

Keep implementation tests synthetic and isolated. A staging or preview frontend using a production database is not isolation. Fail closed on ambiguous routing, absent required services or unexpected live credentials; never repair a test by redirecting it to production.

An advanced owner may grant a bounded release/correct/redeploy window when risk permits. Define exact outcome, targets, actions, data pathway, expected revision, recovery, expiry/revocation and hard stops. Verify authority and capability before each action. Carry unchanged valid authority across ordinary corrections rather than seeking repetitive approval; do not silently renew an expired grant or expand its allowlist. Execution tools can separately require direct-owner provenance for consequential actions: transmit existing authority without inventing new scope or bypassing that requirement.

A single-user project's tolerance for reversible live instability must not become a default for customers, multi-tenancy, regulated data or difficult migrations. Evaluate staging, review and rollout requirements for the receiver. Release dispatch alone proves nothing about successful deployment; verify each affected boundary, exact served identity, relevant behavior and cleanup. Recovery is complete only after its outcome is verified. All such controls require implementation and validation before an authorization can use them.
