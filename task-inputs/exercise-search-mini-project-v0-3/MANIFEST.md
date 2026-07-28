# Temporary reference-input manifest — Exercise Search Mini Project v0.3

**Status:** Immutable temporary reference package after launch

## Repository and baseline

- Repository: `niallfagan/adaptive-training-app`
- Verified implementation baseline: `main` at `e886ee7b4e941b2f95a79baceefc33c133286237`
- Temporary reference branch: `reference/exercise-search-mini-project-v0-3-20260728`
- Final reference-head SHA: supplied and pinned in the owner-approved Codex prompt after this manifest commit is verified
- Reference root: `task-inputs/exercise-search-mini-project-v0-3/`

The reference branch is an input shelf only. The implementation branch must be created directly from the verified `main` baseline, never from this branch or any of its commits.

## Current owner decisions that control this package

The current owner-approved task brief and Codex prompt outrank every package file where they conflict. In particular:

1. Exercise-title search is included only in the current Workout/Today experience, not in History.
2. The HTML mockup belongs to a broader future-UI direction. It demonstrates the search affordance and inline-link behavior only. Do not imitate or import its overall card design, typography, colors, completion control, navigation, spacing system, or other future-UI presentation into the current application.
3. Translate the approved search behavior into the existing repository UI with the smallest supporting presentation change.

## Inputs and classifications

### 1. Functional decision source

- Reconstructed filename: `Exercise_Search_Mini_Project_v0.2.docx`
- Transport paths: `docx-base64/part-00.txt` through `docx-base64/part-07.txt`
- Classification: **migration or decision source**
- Authority: functional and interaction requirements, subject to the current owner decisions and current Codex prompt
- Required disposition: inspect and use as a decision source; do not copy the document or its transport files into the implementation branch or pull request
- Reconstructed DOCX SHA-256: `1214573e8886d54bab62e0cbf888f93d0469f5199841fd8555855e7b81ebf120`
- Concatenated base64-text SHA-256: `87d5cfdbea1ad79b1a8b7f8573b7e2f79f02a858f9390413f55593db871b9440`

The DOCX is stored as lossless base64 text because the GitHub connector accepts UTF-8 text files rather than arbitrary binary uploads.

Reconstruct and verify it in a disposable local location, not in tracked implementation paths:

```python
from pathlib import Path
import base64
import hashlib

root = Path("task-inputs/exercise-search-mini-project-v0-3")
encoded = "".join(
    path.read_text(encoding="utf-8")
    for path in sorted((root / "docx-base64").glob("part-*.txt"))
)
assert hashlib.sha256(encoded.encode("utf-8")).hexdigest() == "87d5cfdbea1ad79b1a8b7f8573b7e2f79f02a858f9390413f55593db871b9440"

docx_bytes = base64.b64decode(encoded, validate=True)
assert hashlib.sha256(docx_bytes).hexdigest() == "1214573e8886d54bab62e0cbf888f93d0469f5199841fd8555855e7b81ebf120"

output = Path.cwd() / ".tmp-exercise-search-reference" / "Exercise_Search_Mini_Project_v0.2.docx"
output.parent.mkdir(parents=True, exist_ok=True)
output.write_bytes(docx_bytes)
print(output)
```

Render or otherwise inspect the reconstructed document before relying on it. Remove the disposable reconstructed file before task closeout.

### 2. Runnable visual/interaction reference

- Path: `exercise-search-mini-mockup-v0.3.html`
- Classification: **reference only**
- Authority: demonstrated search-arrow placement and inline warm-up/cool-down link treatment only
- Explicit non-authority: overall future card design, typography, colors, prescription layout, completion control, navigation, and other visible future-UI elements
- Required disposition: open and operate it as a reference; do not copy it wholesale or commit it to the implementation branch
- SHA-256: `164909b63627fa11a1cd10c00a1876a94007c25ae7de12c5490b3d8c43c7434a`

### 3. Source package note

- Path: `README.md`
- Classification: **reference only**
- Authority: identifies the HTML as a visual reference and the DOCX as the functional source
- Required disposition: read for orientation; do not copy it into the implementation branch
- SHA-256 of the supplied source note: `381c8595fb3cef81c72e188c551a80bf397a0433d941c4f7737de2eeaee85088`

## Authority hierarchy for implementation

1. Current owner decisions and the complete Codex prompt.
2. Current repository authorities and implementation contracts.
3. The DOCX functional decision source, except where level 1 or level 2 explicitly resolves integration differently.
4. The runnable HTML reference for the narrowly identified affordance and inline-link presentation only.
5. The source README for orientation only.

Repository inspection controls how the approved behavior is integrated safely into the existing application. The reference package does not authorize unrelated UI redesign or broader product work.

## Ancestry and publication prohibitions

- Do not create the implementation branch from the reference branch.
- Do not merge, rebase, cherry-pick, or otherwise import reference-branch ancestry.
- Do not open a pull request for this reference branch.
- Do not commit reconstructed DOCX files, base64 chunks, the mockup, this manifest, or any `task-inputs/` path to the implementation branch.
- Before implementation publication and again at final handoff, prove that:
  - the implementation merge base is the required verified `main` baseline;
  - no reference-input commit is in implementation ancestry;
  - no unintended `task-inputs/` path is in the implementation diff or pull request; and
  - every input has the disposition required above.

## Security and data classification

This package contains no secrets, credentials, cookies, production records, live user data, authentication evidence, or service-account material. It is a product/UX reference package only.

## Immutability and cleanup

After the final reference-head SHA is pinned in the Codex prompt, treat this branch and package as immutable. Do not update, merge, or delete the branch during implementation. Deletion requires separate product-owner authorization after implementation acceptance and merge, or after formal abandonment.
