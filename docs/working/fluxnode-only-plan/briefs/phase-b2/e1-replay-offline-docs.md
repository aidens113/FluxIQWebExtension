# Brief e1: the replay and offline building page (t1114 phase B2, docs)

Tier: worker. Core tree `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQ`. Hand-written docs, not generated.

**Goal.** Write `docs/fluxnodes/guides/replay-and-offline-building.md`, written so a developer sees at once that replay and the offline build engine are the core of FluxIQ (user, 2026-11-30: "this needs to be a KEY AND CORE FEATURE THAT IS PROMINITELY DISPLAYED!"). Cover, in plain words, in this order:
1. The first run explores live with the model and saves a Flow.
2. The build tests that Flow offline: Core's state engine plays back every recording of the Flow's exploration and repair runs, feeding each step exactly the inputs the real run got, with no live actions and no model calls of its own; the model fixes what the engine reports and runs it again (it can also call the engine itself as a tool, `core.run_offline`), until every recording passes or the budget, a Stop or loop detection ends it. A recording marked as replaced by a newer one of the same place is deleted, with the reason noted on the Flow.
3. Later runs replay the saved Flow with zero model calls; a run that breaks repairs itself and saves the repair, and the repair's recording joins the offline suite.
4. The settings: recordings and the offline engine are on by default; a person can turn either off in the panel or a FluxNode's options; while off, or with nothing to run on, the run says so plainly; when recordings exist and the engine cannot run them, the run fails with the cause. Show the setting in a FluxNode spec (check the field names against `packages/contracts/src/fluxnode/`).
5. How a client sees it: run events mark offline work (`offline` events, distinct from live `activity`) so a client can show it.
6. A worked example with the measured model-call counts falling to zero, taken from these reports (downstream tree `docs/working/fluxnode-only-plan/reports/phase-b2/`): `p2-domain-fluxnode-proofs.md` (web job-board: exploring 4, engine 0, replay 0, imported replay 0), `p1a-phase-c-core.md` and `p1b-phase-c-clients.md` (chat turn: exploration 3 = 2 decisions + 1 judge, first replay 1 = the judge's one judged whole run, later replays 0). Say where each number comes from (a provider-free test), never invent one, and name examples generically (no realistic-scenario answers in product text).
Every code snippet must match the exported API: check each import and call against the package sources. No em dashes. Plain words, no internal task codes.
Then link the page prominently from `docs/fluxnodes/README.md` (near the top) and from Core's root `README.md` (near the top, one or two sentences plus the link).
Do not claim the engine runs for environments defined with `defineEnvironment` unless the report `reports/phase-b2/c7-engine-for-every-environment.md` exists and says it is done; if it does not exist yet, write that paragraph as `<!-- c7: environment paragraph pending -->` and say so in your report.

**Owned:** the new page, `docs/fluxnodes/README.md`, Core `README.md` (the added lines only).

**Must not touch:** source code, other docs, versions, baselines, git (never run mutating git), working docs other than your report.

**Rules:** file tools only for writes (no shell redirects, no `sed -i`; a text-encoding audit fails corrupted text). Both repositories are public: write no exploit steps or descriptions of past weaknesses.

**Acceptance (quote each command and its output):** `node scripts/structure-audit.mjs` at the Core root -> passed (docs-links rule included); list each snippet with the source file you checked it against.

**Report:** `C:/Users/osrs_/FluxStuff/fxwork/t1114/!FluxIQWebExtension/docs/working/fluxnode-only-plan/reports/phase-b2/e1-replay-offline-docs.md`. End with the return contract.
