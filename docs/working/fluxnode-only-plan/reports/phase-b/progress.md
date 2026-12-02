# t1114 phase B progress (sub-supervisor)

Updated: 2026-11-30, after wave 3. Interfaces are frozen in `interfaces.md` (I-1 to I-10). Per-lane reports are in this directory.

## Lanes landed and verified by me

| Lane | Tier | Report | My verification |
|---|---|---|---|
| B1, B1b contracts | Sonnet | b1-contracts.md, b1b-contracts-offline.md | `npx vitest run src/fluxnode src/connection` (contracts) -> 37 files, 218 passed |
| B4 per-call runtime view | Opus | b4-runtime-view.md | runtime-selection tests -> 10 passed |
| B7 chat wrapper (+ follow-up) | Sonnet | b7-wrapper.md | fluxnode tests -> 33 passed (wave 1); follow-up reports 944 passed, re-run at integration |
| B10 (comments, trace-state port) | Opus | b10-simulation.md | answered: D8 cannot work from the call trail; replaced by B10a and B10b |
| B10a recordings and settings | Opus | b10a-recordings.md | in the combined run below |
| B10b and B10c offline engine | Opus | b10b-offline-engine.md | in the combined run below |
| B11 SDK connection | Opus | b11-sdk-connection.md | to re-run at integration |
| B2 FluxNode service (+ follow-up) | Opus | b2-fluxnode-service.md | in the combined run below |
| B3 events | Sonnet | b3-events.md | in the combined run below |
| B5 authenticated mount | Opus | b5-mount.md | in the combined run below |
| B6 conversation onto FluxNode | Opus | b6-conversation.md | in the combined run below |

**Combined run.** In packages/fluxiq I ran `npx vitest run` over the service directories `fluxnode`, `answer-first`,
`flow-recordings`, `offline-settings`, `conversation-requests` and `runtime-selection`, plus `src/runtime/conversations`,
`src/server/fluxnode-api`, `src/runtime/recording/gateway-trace` and `src/programs/_shared/tests/fluxnodes`.
- Result: 343 files and 2157 tests passed, 1 failed.
- The failure is `panel-assistant.test.ts`. It expects an em dash, which predates t1114.

**Typecheck.** `tsc --noEmit` on packages/fluxiq gave errors only in the 4 old chat-route test files in
`programs/automation-studio/api/tests/`. They are being rewritten in wave 4.

**Structure audit.** `node scripts/structure-audit.mjs` gave "passed (593 warnings, 1736 baselined)" and "2 baseline entries can be lowered". Baselines belong to the lead.

## Wave 4 (running)

- Follow-ups on B2, B6 and B10c.
- API-key payment, hosted member policy, and one FluxNode service in the CLI.
- B9 panel.
- D1 extension adapter.
- D2 Lab (two lanes).

After wave 4: B8 (door removal and the rule), D3, phase C, docs.
