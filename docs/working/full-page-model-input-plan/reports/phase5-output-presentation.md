# Phase 5 output presentation (t1112): implementation report

## Outcome

Done for the presenter and the contracts walker, built as the lead approved them (answers 1-6 recorded in the plan's Current State). Consumer integration is a separate dependent unit, so it is not claimed here: model tools, completion feedback, both judges and the request transport remain to be wired. Everything is in the t1112 Core tree. The downstream tree changed only by this report. No version was edited; the lead sets contracts 0.31.0 and fluxiq 0.64.0.

## What changed and why

### Contracts: one resumable traversal

Everything is under `packages/contracts/src/record-sets/json/`.

- **`walk.ts` (new).** `automationStudioRecordJsonWalker(value, options?, from?)` returns `{ next(): string | undefined; position(): AutomationStudioRecordJsonPosition }`.
  - It walks frames, so memory is the open container chain rather than every pending sibling. Positions are opaque, immutable and share that chain, so resuming costs O(depth) and never re-encodes earlier output.
  - Options are `canonical`, `formatting` (unchanged), `read: "property" | "frozen-own-data"` and `leafUnits`.
  - A position is refused (`records.invalid_position`) if it belongs to a different root value or different options.
  - These option combinations are refused with `records.invalid_walk_options`: own-data reads together with `legacyStable` or `compareKeys`, and `leafUnits < 1`.
- **`fragments.ts`.** `automationStudioRecordJsonFragments` is now a thin loop over the walker. Its signature and every fragment are unchanged.
- **`own-data.ts` (new, exported).** `automationStudioRecordJsonOwnData.open(container, canonical)` and `.get(container, key)` read through descriptors only.
  - They raise `records.invalid_json` for accessors and non-plain prototypes, and `records.mutable_json` for containers that are not frozen.
  - Undefined object members are omitted and array holes read as null, matching canonical encoding.
  - Canonical key lists are cached per frozen container.
- **`string-piece.ts` (new, internal).** The bounded leaf encoder. It calls `JSON.stringify` on code-point-aligned substrings, so the pieces concatenate to exactly `JSON.stringify` of the whole string. A huge leaf is never encoded whole.
- **`index.ts`.** Now exports `own-data.ts` and `walk.ts`.
- **Tests (new):**
  - `tests/historical-fragments.ts` is a frozen copy of the earlier generator, used as the oracle.
  - `tests/fragments.test.ts` checks fragment-by-fragment equality, including refusals and error text, over:
    - 1,500 random values in canonical and plain mode, with and without `legacyStable` and `compareKeys`;
    - edge values: holes, undefined, functions, symbols, bigint, Date, a class instance, cycles and own `__proto__`;
    - 6,000-deep and 20,000-row values.
  - `tests/walk.test.ts`, `tests/own-data.test.ts` and `tests/string-piece.test.ts` cover the new files.

### Core presenter: `packages/fluxiq/src/runtime/model-presentation/`

| File | Holds |
| --- | --- |
| `index.ts` | The barrel: `createModelJsonPresenter` and the public types. It is not added to `runtime/index.ts` or the package exports. |
| `types.ts` | The approved API types |
| `presenter.ts` | Orchestration |
| `budget.ts` | Reuses `automationStudioLlmTokenBudgetBytes` and `estimateAutomationStudioLlmTokensFromUtf8Bytes`; adds no estimator |
| `envelope.ts` | The exact response texts, plus a self-consistent token figure |
| `pointer.ts` | RFC 6901 pointers over own members |
| `sizes.ts` | Canonical sizes, memoized per frozen container |
| `pace.ts` | Cooperative yields and the cancel sentinel |
| `canonical.ts` | The walker options: canonical, frozen-own-data, `leafUnits` 4096 |
| `ledger/ledger.ts` | Opaque handle and cursor ids |
| `modes/` | `json.ts`, `records.ts`, `structure.ts`, and shared `slice.ts`, `whole.ts`, `escaped.ts`, `types.ts` |

Test files:

- `tests/presenter.test.ts`
- `tests/drain.ts` (support that drains a cursor chain and rebuilds what it showed)
- `ledger/tests/ledger.test.ts`
- `modes/tests/escaped.test.ts`
- `packages/fluxiq/src/tests/model-presentation-canonical-output.test.ts`, which runs the real t1110 graph. It lives in `src/tests` because its two subjects span directories.

**API as built.**

`createModelJsonPresenter()` returns:

- `retain(authority, subject)`, which returns `{ handle }`.
- `present(authority, { handle, mode?, pointer?, cursor? }, { allowanceTokens }, signal?)`, which returns a Promise of one of:
  - `shown`: `text`, `encodedBytes`, `asStringBytes`, `estimatedTokens`, `estimate`, `allowanceTokens`, `kind`, `mode`, `pointer`, `node`, `coverage { unit, startIndex, endIndexExclusive, total }`, `complete`, `next`;
  - `overflow`: the same metadata plus `minimumEstimatedTokens`, with `complete: false` and `next: null`;
  - `refused`: `reason` and `text`.
- `release(owner)`.

The arguments and the response text work as follows:

- `authority` is `{ owner, generation }`, two host objects compared by identity.
- `subject` is `{ kind: "records", records }` or `{ kind: "value", value }`, and every container in it must be frozen.
- The response text is canonical JSON with this fixed key order: `presentation`, `handle`, `kind`, `mode`, `pointer`, `node`, `coverage`, `complete`, `next`, `estimate`, then one payload field: `json`, `records` or `children`.

**Authority.**

- Ids are a one-letter prefix, an 8-character instance tag and 16 random base64url characters.
- A model-sent id is only a lookup key: it resolves just for the same owner under that owner's latest generation.
- The first newer generation seen retires the older one for good. Its ids become tombstones that answer `stale_generation`, so a cleared and recreated generation cannot revive them.
- Refusal reasons: `request_invalid`, `allowance_invalid`, `unknown_handle`, `unknown_cursor`, `restarted`, `foreign_owner`, `stale_generation`, `cursor_mismatch`, `pointer_invalid`, `pointer_missing`, `mode_not_applicable`, `subject_mutable`, `subject_unreadable`, `cancelled`.
- Refusal text is a fixed `{"presentation":"refused","reason":...}`. No value or trap message ever reaches it.
- Broken presenter invariants (no progress, or a response over budget) are raised to the host as exceptions, never turned into refusals.

**Budget.**

- Before filling a page, the presenter reserves the envelope at its widest: every number at its largest and a full-length cursor in place of null. The final measured text is checked against `allowance * 3` bytes.
- If not even one unit of progress fits, the result is `overflow` with the smallest allowance that does progress. That figure counts the wider digits that allowance itself writes; a test proves it.

## Commands run and observed results

All commands ran in the Core t1112 tree.

1. `pnpm exec vitest run src/record-sets/json` in `packages/contracts` gave **5 files, 17 tests passed**, run again after the final test edits.
2. A one-off timing comparison of the old and new generators over canonical fragments of 100,000 rows took 730 ms (old) and 737/593 ms (new), with identical character counts. The temporary bench file was deleted.
3. `node scripts/build-cache/cli.mjs contracts:build` exited 0 (step `contracts:build`, 31.5 s), before the Core tests ran.
4. `pnpm exec vitest run src/runtime/model-presentation src/tests/model-presentation-canonical-output.test.ts` in `packages/fluxiq` gave **4 files, 14 tests passed**, run again after the final edits. Inside that run:
   - 10,002 records were drained at 220 and 20,000 tokens. Records mode and json mode each took more than 1,000 pages at 220. Every record is exact, the late-only value arrives, and the json drain equals the canonical bytes.
   - A 120,001-unit Unicode scalar and a 30,000-unit key (lone surrogates, an emoji, quotes, control characters and U+2028) drained exactly at 150 and 50,000 tokens, with more than 500 pages at 150. The key showed as `keyShown:false` in structure mode.
   - 12,000-level JSON drained exactly at 400 and 100,000 tokens, and a 12,000-segment pointer reached its bottom.
   - Explicit forms were shown complete, never as overflow: `0`, `-0`, `false`, `null`, `""`, `[]`, `{}`, empty records, and own `__proto__`, `constructor`, `prototype` and empty keys. No prototype pollution occurred.
   - At 20 tokens the result was overflow with no data field. A retry at the stated minimum showed a page.
   - The authority and refusal cases above all held. Getter and Proxy cases leaked no secret and invoked no getter. Mutable data was refused as `subject_mutable`.
   - An abort before the request, and an abort in the middle of a size pass, both returned `cancelled`, and a later request succeeded.
   - Real t1110 output: a filtered graph over 10,002 sealed source rows produced 5,002 output rows, including a 12,000-level value and a late-only value. It drained exactly in records and json modes at 240 and 40,000 tokens (more than 100 pages at 240). The canonical output, `JSON.stringify(result)` and the private output identity were unchanged afterwards, and the serialized result does not contain the late value.
5. `pnpm exec vitest run src/record-sets` in contracts gave **37 files, 452 tests passed**. `pnpm exec vitest run src/engine/automation/data-graph` in fluxiq (together with the presenter tests) gave **13 files, 45 passed**. The data-graph tests hash with the rebuilt contracts output.
6. `node scripts/build-cache/cli.mjs contracts:check fluxiq:check`:
   - The first run failed with one test-only type error, `presenter.test.ts(70,68) TS2322`. I fixed it.
   - A rerun of `fluxiq:check` then passed, 27.2 s.
   - The final run, `node scripts/build-cache/cli.mjs contracts:check fluxiq:check contracts:build fluxiq:build` on the final sources, exited 0:
     - `contracts:check`: 5.2 s
     - `fluxiq:check`: 20.9 s
     - `contracts:build`: 21.4 s
     - `fluxiq:build`: 154.8 s
7. `node scripts/structure-audit.mjs` in Core:
   - The first run found 5 violations in my test files: `as never` casts, a cross-directory import into `data-graph/tests/support.ts` (now through its `tests/index.ts` barrel) and packed statements. I fixed them.
   - Final result: `structure-audit: passed (590 warning(s), 1747 baselined)`, with no warnings on any new file and the baseline file untouched.
8. `node scripts/structure-audit.mjs` in the downstream t1112 tree: `structure-audit: passed (267 warning(s), 579 baselined)`.

## Not verified

- No full suites, browser, Lab, provider or panel runs, as the brief requires.
- No consumer is wired, so there is no evidence yet about actual serialized tool, history, recall, completion or judge requests. Those belong to the dependent units.
- The timing comparison was a single in-process run on this machine, not a benchmark suite.
- The presenter imports no provider, client or storage module; I checked that by reading the code, not with a test.
- Memory growth from cursors that are re-read repeatedly within one generation is bounded only by `release` or by retiring the generation. I did not measure it.

## Open questions or contradictions found

- **Proxy behaviour.** A Proxy over a frozen target whose traps are honest is accepted, because Proxy invariants force truthful descriptors for frozen members. A Proxy whose trap throws is refused as `subject_unreadable`.
- **Consumers must send `text` verbatim.** `encodedBytes` and `estimatedTokens` hold only then. When a consumer embeds `text` as a JSON string, `asStringBytes` is the exact size; any other embedding must be re-measured.
- **Undefined members are dropped.** Object members whose value is `undefined` are omitted, as canonical hashing already does, so they are never shown. t1110 output is validated JSON, so this does not lose data there.
- **Overflow floor is slightly conservative.** The overflow minimum assumes the widest envelope (every number at its largest and a full cursor), so it can be a few tokens higher than strictly necessary. It never claims less than what progresses.
- **Documentation.**
  - I updated `docs/architecture/pure-data-processing.md` (walker paragraph) and added `docs/architecture/model-presentation.md`, linked from it.
  - I did not add a link in `docs/architecture/README.md`; that is the lead's choice.
