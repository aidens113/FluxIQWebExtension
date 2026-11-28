# t1106 browser hierarchy capture

## State and ownership

Implemented only the new downstream hierarchy contracts/parsers and source serializer, plus their adjacent isolated tests. The public domain/client barrel exports the new contract directory. No transport, dispatch/catalog, legacy reader, engine, model-view or Core source edits belong to this unit.

The worker passed **18 hierarchy tests + 3 domain parser tests**, and the lead independently passed those same 21 tests. An isolated strict TypeScript check then found three own-module type errors; the worker corrected concrete observer booleans for `exactOptionalPropertyTypes` and explicitly typed a test's child ID. Strict checking and the 18 affected hierarchy tests passed afterward. Source is frozen for integration; broader package/audit checks must share a source freeze with the transport owner.

## Frozen capture API

`apps/extension/src/content/extraction/hierarchy/index.ts` exports:

```ts
captureWebElementHierarchy({
  roots: readonly Element[],
  writer: AutomationStudioDatasetCaptureWriter,
  begin: { datasetId, sourceKey, schemaKey: "web.hierarchy.v1", mediaType: "application/json" },
  provenance: { readId, sourceId, capturedAt },
  privacyMasks?: readonly (
    | { kind: "subtree"; target: Node | null }
    | { kind: "attribute"; target: Element | null; namespace: string | null; name: string }
  )[],
  chunkBytes?: number
}): Promise<AutomationStudioDatasetCaptureReceipt>
```

`WebHierarchyCaptureOptions` / `WebHierarchyPrivacyMask` expose its argument types. Neutral writer/receipt types come through the type-only `fluxiq/automation` public seam; incremental runtime hashing comes from portable `@fluxiq/contracts/records`.

The caller resolves roots and privacy sources; the serializer neither infers selectors nor accepts answer-column filters. It owns `writer.begin/append/finish/fail`, waits for each append acknowledgement, and hashes exactly the concatenated bytes Core persists. `chunkBytes` defaults to 64 KiB and bounds one transport work unit only; even a one-byte work unit retains every record byte. There is no total root/node/string/record-size/depth cap.

The transport worker's separate, trusted `contentDatasetCapture(commandId)` context supplies `writer`, `begin` without `schemaKey`, provenance and chunk size. A future caller adds only the fixed `schemaKey: "web.hierarchy.v1"`. That caller is not wired here.

## Stored record format and counts

Each root occurrence produces one framed JSON record:

```text
{
  format: "web.hierarchy.v1",
  occurrence: { id, ordinal, readId, sourceId, capturedAt },
  rootId: 0,
  nodes: [ { id, kind, ...node data and ordered relationships }, ... ],
  coverage: {
    scope: "loaded_roots",
    closedShadow: "not_observable",
    issues: [...generic codes],
    exclusions: { count, reasons }
  }
}
```

**Neutral receipt `recordCount` counts root occurrences.** It does not automatically count inferred list items or all descendant nodes. One list container can therefore be `recordCount: 1` while its graph retains thousands of item subtrees. The next projection must distinguish captured roots, graph nodes and processed item rows explicitly. It must not describe one retained container as only one list item captured. Full graph children remain available to processing.

`WebAutomationHierarchy{Attribute,Node,Occurrence,Coverage,Record,Metadata}` are public through `@fluxiq-web-extension/domain/client`. `webAutomationHierarchyNodeValue` validates one decoded node; `webAutomationHierarchyMetadataValue` validates a record envelope independently of its node stream. They reject malformed/sparse ID relationships, invalid state/boundary shapes and unknown schema keys without normalizing source strings or imposing presentation limits. They are shape validators, not a whole-record JSON parser or proof that arbitrary external node references form a complete graph.

Element nodes preserve namespace, original DOM tag spelling, ordered namespace/name/value attributes, ordered child IDs and separate safe live control state. Text, comment, CDATA, processing-instruction, document, fragment and doctype nodes retain their data. Light DOM, open-shadow roots, template fragments and accessible frame documents have separate graph relationships. Slot assignments reference one uniquely serialized original node body rather than duplicating that body. Repeated supplied roots remain separate occurrences, even when they are the same physical element or have equal values.

Serialization is iterative. The producer builds one node descriptor at a time, escapes large strings in small fragments and streams them to bounded byte parts; it never stringifies a nested capture or concatenates the whole capture to hash it. The node identity/relationship metadata grows with the actual tree, not a fixed truncation limit.

## Privacy and source consistency

The shared `isSensitiveFieldSignature` policy is applied using live signatures from each document realm, rather than current-realm `instanceof` gates. Physical parents, assigned slots, shadow hosts and accessible frame owners all participate in privacy ancestry. Protected subtrees become generic excluded markers before their text, attributes or live values are read into serializer bytes. Explicit privacy masks resolve before any writer begins; unresolved or out-of-scope masks fail closed. Masked value attributes also suppress their direct live-value aliases. Local file paths/names remain excluded; only safe file-presence state is retained. Ordinary unshown answer columns never become privacy exclusions.

Preflight registers accessible source boundaries before asynchronous begin and hashes safe live control baselines without retaining their values. Mutation observers cover captured subtrees and composed ancestor attributes in the proper document realm, preserving earlier subtree observation options when scopes overlap. Input policy transitions, including external label changes, refuse before another part is sent. Each acknowledgement checks for source mutation; serialization cannot overwrite the initial live-control baseline. Final checks verify document/frame identity and safe live state. Observed changes fail the capture explicitly and keep any already committed parts marked failed; writer/storage errors cannot turn into ordinary successful extraction.

Closed-shadow absence cannot be proven from `shadowRoot === null`, so the format records the global inability to inspect closed roots. That capability uncertainty alone does not make every ordinary element incomplete. Actual unobservable frames/unsupported nodes and unavailable observation support produce explicit incomplete-source issues. This captures the supplied currently loaded roots and their entered relationships, not unloaded data or every site page. Paging/loading is separate Flow work.

## Actual validation

- Metafile inspection of the three selected hierarchy test entries: **294 static inputs, zero moving transport/background/message-handler/Core-gateway source inputs**. The existing domain/client barrel retains stable external Core components/action-effect/target-matching/actionability and websocket imports; no current-view/LLM behavior is claimed. Only the portable digest is a runtime Core helper required by the subject.
- From `apps/extension`: `$env:EXTENSION_TEST_BUILD_LABEL='t1106-hierarchy'` then `node scripts/test-extension.mjs content/extraction/hierarchy/tests` -> initially **14 passed**; after the lead's consistency review/regressions **18 passed**; final affected rerun after type fixes **18 passed**, 1.61 s runner total.
- From `domain`: `$env:DOMAIN_TEST_BUILD_LABEL='t1106-hierarchy'` then `node scripts/test-domain.mjs actions/extract-hierarchy/tests` -> **3 passed**. These parser sources did not change after their passing rerun.
- Lead independently reran the frozen serializer/parser owner tests -> **18 + 3 passed**.
- Lead's isolated strict tsc configuration, `.test-build-scratch/t1106-lead-types/tsconfig.json`, extends normal extension settings but includes only hierarchy source/tests and public transitive types. First run found three own-module errors. From `apps/extension`, `node node_modules/typescript/bin/tsc -p .test-build-scratch/t1106-lead-types/tsconfig.json --pretty false` -> **exit 0** after correction.

Passing cases include **1,003 root occurrences**, duplicate/idempotent framed transport, >64 KiB Unicode/escaped scalars, depth 96, mixed whitespace/attribute order, hidden loaded content, open shadows/slots/templates, same-origin and unavailable frame handling, cross-realm sensitive controls, composed privacy ancestors, explicit mask/file protection without value access, mutation across acknowledgements, ancestor policy and external-label changes, silent pre-begin/later-record control mutation, root detachment/frame replacement, invalid acknowledgements and writer failure. Fixtures are isolated provider-free DOM objects; no browser or user's data was opened.

## Still required

This is a capture foundation. New hierarchy action routing, trusted transport caller integration, legacy scalar/list adapters, complete-original processing/replay and model receipt projection remain unimplemented here. In particular, processing must consume complete originals and must not retain infrastructure default 1,000/10,000-row truncation as compatibility behavior. Only intentional user filtering/order/output counts belong in the derived result.

No live browser, real-site/Lab, physical memory profile or full runtime retention/processing acceptance was performed. Full downstream package checks and structure audit await the shared transport/source freeze; this unit does not claim those gates passed yet. No git mutations, package version edits, panel management, model/provider calls, baseline changes or source data logging occurred.
