# Brief r3-e (worker-heavy): a collapsed run is found in real lists (F1)
Read `_common.md`, `_common3.md`, finding F1 and "the eight pages" in `reports/t1134/r2-g-recorded-pages.md`.

**Goal.** A view stands within its token allowance by collapsing the record lists a person would collapse. Today `build-entries` compares whole subtrees, so ikea's 24 product cards never form a run (23,052 of 20,000), hackernews rows never do, and rendering re-renders at each step (6.2 s). The measured what-if (the shape without its children's shapes, keeping the node's own shown words) gives 19,914 in 0.5 s.

**Do** in `C/runtime/environment-nodes/view/**`: choose the shape rule by root cause (what makes siblings the same kind of record: same node kind and the same arrangement of shown parts, not their exact subtree), handle a record spanning several sibling nodes if it is neutral to do so (a hackernews story is three rows), keep short runs whole before long ones are cut so nothing is cut that did not need it, and remove the repeated full renders (measure). Rules that never bend: captured data is never cut; every shown node is either in the view or in exactly one run's remaining range, counted; ids do not change; nothing is cut while the view fits.

**Proof.** `node D/scripts/environment-proof/index.mjs --core source` on all eight pages before and after (through the heavy slot): texts missing 0, controls missing 0, tokens, first view within 20,000 or the honest reason why not, timing. Quote the two tables and every change in what a first view shows the model (which page, which run, how many members shown before and after). Also `renderEnvironmentView` at allowances 3000, 4000, 5000 on hackernews, eldorado and remoteok.

**Owned.** `C/runtime/environment-nodes/view/{build-entries,entry,fit,layout,render,run,rendering,session}.ts` and new files in `view/`, its `tests/`. Not `line-text.ts` (r3-c). `scripts/environment-proof/**` read only.
**Acceptance.** `src/runtime/environment-nodes/view` and contracts untouched; the proof table; audit. Report label `r3-e-collapse`.
