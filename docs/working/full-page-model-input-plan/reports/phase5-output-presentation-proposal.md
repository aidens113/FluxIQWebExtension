# Phase 5 output presentation: proposal for lead approval (t1112)

## Outcome

Partial: this is the brief's first step only. These are a read-only inspection and a proposal. No source, test or build file changed, and nothing ran except `git`/`grep`/`cat`/`ls` reads. Source edits wait for the lead's approval.

## What I inspected (actual owners)

- Contracts `packages/contracts/src/record-sets/json/`: `fragments.ts` (`automationStudioRecordJsonFragments`), `serialize.ts`, `formatting.ts`, `copy.ts`, `index.ts`, `tests/complete-json.test.ts`. The fragment generator is iterative, but it has three limits:
  1. It reads members with `current[key]`, which invokes getters and Proxy `get` traps.
  2. It encodes every string and key with one whole `JSON.stringify`.
  3. It keeps a todo stack that holds every pending sibling, so it **cannot resume from a position**. A 10,002-row array pushes about 20,000 tasks up front.
  `fragments.ts` feeds digests and storage (`stable-json.ts`, `run-dataset-*`, `records/source/*`, t1110 `execution/hash.ts`), so its bytes must not change.
- t1110 (in flight, `fxwork/t1110`, uncommitted) edits `json/copy.ts`, `json/tests/complete-json.test.ts` and `selection/**`. I touch none of them. Its private output is `ResultDataGraphDataValue.output = {kind:"records"; records: readonly ProcessingRecord[]} | {kind:"value"; value: JsonValue}`, with `ProcessingRecord = {data: JsonObject; lineage}`. `resultDataGraphOutputData.issue` deep-freezes it (`freezeAutomationStudioDatasetCaptureData`). I read that code only and will not import it.
- The t1111 capture-readback cursor (`service/datasets/capture-readback/cursor.ts`) is an HMAC-sealed JSON cursor with numeric positions and a per-instance generation prefix that expires it on restart. I reuse its restart pattern but not its encoding. Our positions are structural, and a 12,000-deep path sealed into the string would make every model response grow with depth.
- Downstream `domain/src/runtime/llm-evidence/tools.ts:131-132` (t1103 current-view previews) already uses Core's `estimateAutomationStudioLlmTokensFromUtf8Bytes` with the label `"core:utf8-bytes/3 (estimate)"`. Its retained ranges use `{startIndex, endIndexExclusive, nextStart}` (`page-view/retained/memory.ts`).

## Token estimators in Core (lead addition 1)

| Where | Rule | Purpose |
| --- | --- | --- |
| `packages/fluxiq/src/runtime/models/limits/token-estimation.ts`: `estimateAutomationStudioLlmTokensFromUtf8Bytes`, `automationStudioLlmTokenBudgetBytes`, `AUTOMATION_STUDIO_LLM_CONSERVATIVE_UTF8_BYTES_PER_TOKEN = 3` | ceil(UTF-8 bytes / 3) | Shared request sizing: anthropic `provider.ts`/`request.ts`, deepseek `request-body.ts` (adds framing), harness `sized-request.ts`, `reusable-context.ts`, and downstream current-view previews |
| `runtime/models/limits/request.ts:122` `estimateTokens` | max(1, ceil(chars / 4)) | Harness instruction sizing (`harness/instruction.ts:120`) |
| `answer-first/completion/check.ts:154` `CHARS_PER_TOKEN = 4` | chars / 4 | Completion purse keep-back |
| `result-verification/run-trail/window.ts:20` `BYTES_PER_TOKEN = 1.8` + framing | bytes / 1.8 | Judge window preselection |

**Proposal: reuse the first one only, imported from `../models/limits/index.ts`, and add no estimator.** Allowance tokens become a byte budget through `automationStudioLlmTokenBudgetBytes`, and each response reports `estimateAutomationStudioLlmTokensFromUtf8Bytes(encodedBytes)`. The label matches the downstream wording (`utf8-bytes/3`, estimated: true). The other three serve different purposes and stay untouched.

## The proposal, in brief

1. **Contracts:** turn the one iterative traversal into a resumable walker and add a bounded string-piece encoder. `automationStudioRecordJsonFragments` becomes a thin wrapper over the walker and keeps byte-identical output in every existing mode.
2. **Core `runtime/model-presentation/`:** a host-owned presenter that holds references to frozen subjects under host authority objects, plus a small generic ledger that maps opaque handle and cursor strings to server-side records. The presenter returns one encoded JSON response that fits the estimated allowance, or an explicit overflow, or a refusal with a fixed code.

## A. Contracts (portable, `@fluxiq/contracts/records`)

Directory `packages/contracts/src/record-sets/json/`:

| File | Change |
| --- | --- |
| `walk.ts` (new) | `automationStudioRecordJsonWalker`, a frame-based iterative walker with an on-demand immutable position |
| `string-pieces.ts` (new) | `automationStudioRecordJsonStringPieces`, the bounded leaf encoder |
| `fragments.ts` | The body becomes a loop over the walker with default options. The signature and bytes stay the same. |
| `index.ts` | Adds `export * from "./walk.ts"` and `export * from "./string-pieces.ts"` |
| `tests/walk.test.ts`, `tests/string-pieces.test.ts`, `tests/fragments.test.ts` (new) | Owning tests. I do not touch `tests/complete-json.test.ts` (t1110 edits it). |

```ts
// walk.ts
export type AutomationStudioRecordJsonRead = "property" | "frozen-own-data";
export type AutomationStudioRecordJsonWalkOptions = {
  canonical?: boolean;                              // same meaning as today's second parameter
  formatting?: AutomationStudioRecordJsonFormatting; // unchanged; legacyStable only with read "property"
  /** "property" = today's reads. "frozen-own-data" = Object.getOwnPropertyDescriptor only, refuses
   *  accessors, non-frozen containers, non-plain prototypes; never invokes getters/setters/inherited members. */
  read?: AutomationStudioRecordJsonRead;
  /** Max UTF-16 input units of one string/key consumed per yielded piece; default unbounded (today). */
  leafUnits?: number;
};
/** Opaque immutable resumption point, valid only for the same root reference and options. */
export type AutomationStudioRecordJsonPosition = { readonly [brand]: true };
export type AutomationStudioRecordJsonWalker = {
  next(): string | undefined;          // next fragment; undefined when finished
  position(): AutomationStudioRecordJsonPosition; // materialized on demand (no per-fragment allocation)
};
export function automationStudioRecordJsonWalker(value: unknown, options?: AutomationStudioRecordJsonWalkOptions,
  from?: AutomationStudioRecordJsonPosition): AutomationStudioRecordJsonWalker;

// string-pieces.ts
/** Pieces of JSON.stringify(text): each from at most `units` code units, never splitting a surrogate pair;
 *  the first starts with `"`, the last ends with `"`; concatenation === JSON.stringify(text). */
export function automationStudioRecordJsonStringPieces(text: string, units: number, fromUnit?: number): Generator<string>;
```

Mechanics:

- **Frames.** Each frame is `{container, keys (sorted once per container, shared), index, phase, parent}`, so memory is O(depth) instead of O(pending siblings).
- **Positions.** A position is a frame-chain reference plus a phase and an offset within a leaf. Successive positions share their parent frames, so each page allocates only the frames that changed.
- **Leaf encoding.** Leaves call `JSON.stringify` on substrings bounded by `leafUnits` and aligned to code points. Escaping is context-free per code point (lone surrogates come out as `\uXXXX`), so the concatenation stays identical. A huge leaf is never encoded whole.
- **Read errors.** In `frozen-own-data` mode, a trap or accessor raises `records.invalid_json`. The walker never echoes the trap's message.

**Why refactor `fragments.ts` instead of slicing its output:** the existing generator can only restart from the beginning. Draining B bytes in pages of P bytes would cost about B²/2P, which is unbounded for 10,002+ rows. Resuming needs a structural position, so the brief's "reuse the traversal" means that one traversal gains positions.

**Risk control:** `tests/fragments.test.ts` keeps a frozen test-local copy of today's generator as an oracle. It compares bytes across canonical and plain, `legacyStable` (holes, undefined, functions, bigint, non-finite) and `compareKeys`, and also covers deep, large, Unicode and own `__proto__` values.

**Fallback B, if the lead wants zero hot-path change:** add `walk.ts` beside `fragments.ts` without rewiring it, and prove identical canonical bytes against `serializeAutomationStudioRecordJson(v, true)`. That leaves two traversals, so I recommend A.

## B. Core presenter: `packages/fluxiq/src/runtime/model-presentation/`

The final directory name is the lead's call. This one is five segments deep and uses no web words.

```text
index.ts            barrel (internal; not added to runtime/index.ts or package.json exports)
types.ts            shared types below
presenter.ts        createModelJsonPresenter
budget.ts           allowance -> byte budget, estimate label (reuses models/limits)
envelope.ts         iterative envelope composition + exact UTF-8 / embedded-string byte counts
pointer.ts          RFC 6901 resolve via own data descriptors (~0/~1, own "__proto__", no "-")
sizes.ts            memoized canonical byte/count pass (WeakMap per frozen container, cancellable)
ledger/index.ts, ledger/ledger.ts      generic opaque-id ledger (handles and cursors)
modes/index.ts, modes/json.ts, modes/records.ts, modes/structure.ts
tests/*.test.ts, ledger/tests/ledger.test.ts, modes/tests/*.test.ts
```

### Exported internal API

```ts
/** Host-minted object identities. Strings never grant authority. */
export type ModelPresentationAuthority = { readonly owner: object; readonly generation: object };
/** Complete processed JSON the host already holds; every container must be frozen (checked lazily). */
export type ModelPresentationSubject =
  | { readonly kind: "records"; readonly records: readonly JsonValue[] }
  | { readonly kind: "value"; readonly value: JsonValue };
export type ModelPresentationMode = "structure" | "records" | "json";
/** Model-supplied, already descriptor-safely parsed by the tool owner; re-checked here. */
export type ModelPresentationRequest = { handle: string; mode?: ModelPresentationMode; pointer?: string; cursor?: string };
/** Host-owned; never from the model, never passed to computation/selection/storage/publication. */
export type ModelPresentationBudget = { allowanceTokens: number };

export type ModelJsonPresenter = {
  retain(authority: ModelPresentationAuthority, subject: ModelPresentationSubject): { handle: string };
  present(authority: ModelPresentationAuthority, request: ModelPresentationRequest,
          budget: ModelPresentationBudget, signal?: AbortSignal): Promise<ModelPresentationResult>;
  release(owner: object): void;   // drop all handles/cursors of an owner (attempt end)
};
export function createModelJsonPresenter(): ModelJsonPresenter;

export type ModelPresentationResult = ModelPresentationShown | ModelPresentationOverflow | ModelPresentationRefused;
type Encoded = { text: string; encodedBytes: number; asStringBytes: number; estimatedTokens: number;
                 allowanceTokens: number; estimate: { method: "utf8-bytes/3"; estimated: true } };
export type ModelPresentationNode = { type: "object" | "array" | "string" | "number" | "boolean" | "null";
                                      count?: number; canonicalBytes: number };
export type ModelPresentationCoverage =
  | { unit: "records" | "children"; startIndex: number; endIndexExclusive: number; total: number }
  | { unit: "bytes"; start: number; endExclusive: number; total: number };
export type ModelPresentationShown = Encoded & { status: "shown"; kind: "records" | "value"; mode: ModelPresentationMode;
  pointer: string; node: ModelPresentationNode; coverage: ModelPresentationCoverage; complete: boolean; next: string | null };
export type ModelPresentationOverflow = Encoded & { status: "overflow"; kind; mode; pointer; node;
  minimumEstimatedTokens: number; complete: false; next: null };
export type ModelPresentationRefused = Encoded & { status: "refused"; reason: ModelPresentationRefusal };
export type ModelPresentationRefusal = "unknown_handle" | "unknown_cursor" | "restarted" | "foreign_owner"
  | "stale_generation" | "cursor_mismatch" | "pointer_invalid" | "pointer_missing" | "mode_not_applicable"
  | "subject_mutable" | "subject_unreadable" | "cancelled" | "allowance_invalid";
```

Field notes:

- `text` is the exact encoded response (canonical JSON) and `encodedBytes` is its UTF-8 size. The figure holds only if the consumer sends `text` verbatim. `asStringBytes` is exact for a consumer that embeds it as a JSON string. A consumer that embeds it any other way must re-measure.
- Refusal text is a fixed small envelope: `{"presentation":"refused","reason":...}`. It never carries values or trap/error messages.

### Envelope (canonical, fixed key order)

```json
{"presentation":"shown","handle":"h…","kind":"records","mode":"records","pointer":"",
 "node":{"type":"array","count":10002,"canonicalBytes":1234567},
 "coverage":{"unit":"records","startIndex":40,"endIndexExclusive":52,"total":10002},
 "complete":false,"next":"c…",
 "estimate":{"method":"utf8-bytes/3","estimated":true,"tokens":1987,"allowance":2000},
 "records":[{"index":40,"value":{…}}, …, {"index":51,"fragment":"…","byteStart":0,"byteEndExclusive":4100,"byteTotal":90000}]}
```

- **json mode** carries `"json":"<escaped slice of the canonical bytes>"` with `unit:"bytes"`. Concatenating every page's slice in order gives exactly `serializeAutomationStudioRecordJson(nodeAtPointer, true)`.
- **records mode** works on an array at the pointer. It shows whole elements while they fit. An element too large to fit alone continues as `fragment` pieces of its canonical bytes on the same cursor chain, then whole elements resume. Every page advances by at least one element or at least one code point.
- **structure mode** is the default. It shows the node summary plus a page of children `{key|index, type, count, canonicalBytes}` in canonical key order. A child entry whose key alone cannot fit is shown as `{keyBytes, keyShown:false}` and still advances. Exact bytes are always reachable through json mode.
- **Explicit forms.** Primitive, empty and record subjects all get explicit forms: `0`, `false`, `null`, `""`, `[]` and `{}` show `complete:true, next:null` with their own node type. `count:0` is never shown as overflow, and overflow never carries a data field.
- **Overflow.** The minimum envelope is the skeleton with counts and numbers reserved at maximum width, a real cursor-length placeholder, and one minimum unit (an escaped code point, a child entry or a record start). If that exceeds the allowance, the result is `status:"overflow"` with `minimumEstimatedTokens` and no claim that anything fits or that the data is empty. The request's cursor stays valid, so the host may retry at a higher allowance.
- **Fit check.** The presenter measures the final text and asserts `encodedBytes <= allowance*3`. Numbers are reserved at maximum digits before filling, so the final measurement can only shrink.

### Cursor / authority / range schema (server-side, `ledger/ledger.ts`)

```ts
export type ModelPresentationLedger<T> = {
  issue(authority: ModelPresentationAuthority, record: T): string;      // "<p><instance>.<random>"
  resolve(authority: ModelPresentationAuthority, id: string):
    { ok: true; record: T } | { ok: false; reason: "unknown" | "restarted" | "foreign_owner" | "stale_generation" };
  release(owner: object): void;
};
export function createModelPresentationLedger<T>(prefix: "h" | "c" | string): ModelPresentationLedger<T>;
```

- **Ids.** An id is a prefix, a 48-bit random instance tag, and 96 random bits (base64url), about 25 characters. The model gets nothing else. An id that does not exist is `unknown`, which covers forged or tampered ids. An instance tag from another presenter instance is `restarted`.
- **Owner and generation.** The ledger compares the stored `owner`/`generation` objects by identity with the presented authority: a different owner gives `foreign_owner`. The latest generation seen for an owner supersedes earlier ones. Their records are dropped, but small id tombstones stay so later use returns `stale_generation`, not `unknown`.
- **Handle record:** `{subject, kind}`.
- **Cursor record:** `{handle, mode, pointer, range, position: AutomationStudioRecordJsonPosition | {index}, encodedStart}`. On present, the cursor's handle, mode and pointer must equal the request's or the result is `cursor_mismatch`. Range advance is asserted before issue (byte offset or index strictly increases). Cursors are idempotent within their generation: re-reading the same cursor returns the same page.
- **Invalidation.** The host owns project, task and invocation identity, and graph, source and input invalidation: it mints a new `generation` object. Clear/recreate cannot revive old handles because object identity differs. There is no recapture, no provider or client call and no storage.
- **Cancellation.** `present` is async and yields cooperatively (`node:timers/promises` `setImmediate`) during size passes and filling. An aborted signal returns `cancelled` and issues no cursor.

### Retention

- The presenter holds the host's reference and makes no copy. For t1110 the dependent adapter would `retain(auth, {kind:"records", records: Object.freeze(output.records.map(r => r.data))})`. That array holds about N references, not a result database. Showing lineage is the adapter's choice.
- A container that is not frozen gives `subject_mutable`. Freezing, together with Proxy invariants on non-configurable, non-writable members, is what makes continuation bytes stable.
- `undefined` members are dropped exactly as canonical hashing drops them today. Non-JSON leaves give `subject_unreadable`.

## C. Sharing with t1113 `core.show_more` (lead addition 2)

t1113's W3 renders an environment-node text view and pages a run of repeated siblings. It is not JSON, so the JSON walker and the modes do not apply. These parts could serve both:

1. `ledger/` (opaque handle and cursor ids, owner/generation authority, restart, tombstones, mismatch), with a position of `{list, startIndex}`;
2. `budget.ts` (one estimator and its label, the allowance-to-bytes conversion, the overflow and minimum-estimate rule);
3. the `records`/`children` coverage shape. I propose naming it `startIndex`/`endIndexExclusive` to match the downstream retained ranges.

What that would require:

- the lead freezes `ModelPresentationAuthority`, `createModelPresentationLedger` and the coverage type now and names them stable in both briefs;
- whichever task lands first owns `runtime/model-presentation/ledger/**` and `budget.ts`, and the other imports the barrel after that merge;
- t1113 keeps its own rendering, ids and `core.show_more` tool.

I will not touch any environment, view or `runtime/llm/**` area, and I am not blocked if t1113 does its own paging and converges later.

## D. Docs, versions, checks

- New `!FluxIQ/docs/architecture/automation-studio/model-presentation.md`, plus one paragraph in `docs/architecture/pure-data-processing.md` for the walker and string pieces. If t1110 is editing that file, the lead should tell me; I would put a link-free note in the new doc instead.
- The new `@fluxiq/contracts/records` exports need a contracts minor bump. The lead owns versions.
- Planned narrow checks, after source freeze:
  - `pnpm --filter @fluxiq/contracts exec vitest run src/record-sets/json`
  - `pnpm --filter fluxiq exec vitest run src/runtime/model-presentation`
  - the owning package typechecks
  - `node scripts/structure-audit.mjs` in Core
- Acceptance tests are those in brief lines 21-22: drain to exact bytes at low and high budgets, a huge Unicode scalar and key, 12,000-depth JSON, 10,002+ rows with a late-only value, explicit empty, primitive and record forms, forged/stale/foreign/restarted cursors, cancellation, and getter/proxy cases.
- The real-canonical integration test waits until t1110 reaches dev.

## Not verified

Nothing is implemented. These items are design claims that still need checking:

- the per-page cost of resuming in O(depth), and the walker's overhead on today's fragment hot path;
- V8 behavior on Proxy invariants;
- the byte identity of the planned `fragments.ts` rewrite. The oracle test is planned, not run.

I did not inspect the consumers (tools, judges, history and recall) beyond the t1110 design report.

## Open questions for the lead

1. Should `fragments.ts` be refactored onto the walker (A, recommended), or should the walker sit beside it (B)?
2. Is `runtime/model-presentation/` the final directory name?
3. Is returning the encoded `text` acceptable, given that consumers must send it verbatim or use `asStringBytes`?
4. Should cursors be idempotent within a generation (proposed) or single-use?
5. Should the ledger, budget and coverage interface be frozen now for t1113?
6. Can I edit `pure-data-processing.md`, and which contracts version should I use?
