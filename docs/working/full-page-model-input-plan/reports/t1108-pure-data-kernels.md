# t1108 Pure Data Kernels

Outcome: Done within unit A. Source is frozen for lead verification and integration. This unit does not implement graph admission/runner, model tools, capture/feed integration or saved resultDataGraph persistence.

## Scope And Public Interface

Portable implementation lives under Core `packages/fluxiq/src/components/automation/data/processing/` and is reexported by the existing public `fluxiq/components/automation` entry. Expression and pure step implementations moved there coherently; service paths remain compatibility wrappers. Components no longer import framework pipeline services. Service callback transforms, external dataset/Flow reads, map-to-Flow, sinks and host capabilities stay in the service layer.

Public lower types: ProcessingRecord `{data:JsonObject,lineage:DataLineage[]}`; ProcessingContext `{runId,flowId?,inputs,signal?}`; PureDataStep excludes map/sink/callback transforms/external joins. The public dispatcher executePureDataStep validates declarations and rejects those I/O variants even for an untyped caller. It is an operation dispatcher, not graph admission or a scheduler.

Portable exports include evaluateExpression/readField/isTruthy/compareValues, the existing pure filter/transform/dedupe/sort/limit/aggregate/join/validate kernels, selectJsonValues, jsonSelectStep, expandStep, regexStep, compileRegexExtractor/extractRegex, deriveRecord and keyOf. Original PipelineError/PipelineRejectedError class names and identity are retained through service aliases; ProcessingError/ProcessingRejectedError are aliases to those same constructors.

## Frozen New Operation Shapes

- `json_select {path,as,pointerAs?}` emits one parent-preserving row per actual selected value. Path segments are exactly `{key:string}`, `{index:nonnegativeInteger}`, `{each:true}` or `{descendants:true}`; an empty path selects the root. Descendants includes self in depth-first pre-order. Arrays visit ascending indices; objects use own enumerable Object.keys order. Segments flat-map previous matches in order, preserving repeated occurrences. Missing gives no match; actual null, primitive or empty container remains an actual value. Getter/inherited reads are rejected/ignored rather than executed.
- `expand {from:DataExpression,as,indexAs?}` requires an array and emits every item, including primitives/null, with its parent retained. Empty arrays explicitly produce zero rows; nonarrays fail. Alias/index fields must be distinct.
- `regex {from:DataExpression,pattern,flags?,mode?,as}` retains the parent and writes `{matched,matches:[{text,start,end,groups,named}]}`. Mode defaults first or explicitly all; flags are unique i/m/s only. No match gives false/empty matches. Nontext, invalid flags, unsupported syntax or invalid patterns fail explicitly. Numbered captures exclude group0; unmatched is null, distinct from empty text. Named and output alias fields use safe own-property writes. There is no native-pattern fallback.

Regex compiles once per operation and uses independent matcher state per input. UTF-16 start/end offsets and Unicode advancement after zero-width matches are checked against the pinned library and owning tests. No input/string/match/row cap is introduced. Authored expression bounds remain unchanged; the path segment bound limits program syntax, not source depth.

## Complete JSON And Provenance

Lead approved directly required `contracts/src/fluxnode/json/{canonical,equal,value}.ts` changes: iterative validation, equality and canonical serialization; cycle/non-JSON rejection while shared acyclic objects remain valid; no source-depth refusal. JSON_VALUE_MAX_DEPTH remains a deprecated compatibility export. Valid JSON retains canonical sorted-key, array-order and numeric semantics. Own prototype-named properties stay data; getters and inherited array slots do not become source values.

Lead additionally approved `fluxnode/data/lineage.ts`: remove the 64-contributor and 1024-character source-pointer caps, with actual schema roundtrip tests. Pure derivation retains every contributing pointer and carried lineage entry, including duplicates. Aggregation carries member lineage. PIPELINE_LINEAGE_LIMIT remains a deprecated service export but no longer drops metadata. Sources are never mutated by selection or derived-output construction.

A final built-output probe found native JSON.stringify still overflowed while reporting a valid 12000-level const/enum mismatch. The bounded inventory found the same diagnostic class in the schema parser and unknown expression operator, plus a run-event encoder that accepted deep outputs but could not serialize them. The lead approved fixing this class together. New neutral serializeJson performs iterative, own-property serialization, preserves insertion order by default, optionally sorts keys or omits undefined object members, and refuses all other non-JSON values, accessors, sparse arrays and cycles. canonicalJson delegates to it. describeJsonValue produces complete canonical JSON for valid values and explicit non-JSON wording otherwise. All inventoried arbitrary-JSON diagnostics now use those helpers. Event framing preserves existing ordinary wire bytes and optional undefined-member omission, with full deep output roundtrips.

The remaining production JSON.stringify calls under fluxnode are primitive/key serialization in the new serializer, string-only Flow name/path diagnostics, and fixed-depth typed text/number override structures in spec/hash and overrides digest helpers. They do not serialize arbitrary source JSON. No unrelated owners were changed.

## Approved Ownership Expansion

Besides the brief's contracts expression/step/barrels, new processing tree and service pure steps/expression owners, approved edits include:

- Existing component pipeline source-node, step-node, node-context and node-records, eliminating component-to-framework imports while retaining explicit I/O refusal.
- Service pipelines errors/rejected-error/types, steps derive-record/key-of/index, new json-select/expand/regex wrappers and run/execute-step dispatch.
- Contracts JSON canonical/equal/value and direct tests; lineage and direct tests; new path/regex contract modules.
- Final diagnostic expansion: contracts type-schema parse/validate and adjacent tests, expression diagnostics/tests, neutral JSON serialize/describe helpers/barrel/tests, and HTTP event-stream serialization with adjacent exact-wire/deep roundtrip tests.
- Public component barrel and the exact re2js dependency plus generated lockfile. Package version changes, shared docs, baselines and git remain lead-owned.

## Dependency Evidence

Exact dependency **re2js 2.10.0**, MIT license, installed with lifecycle scripts disabled. Registry metadata names gitHead 5535d1569fb21595721d57bcc8c18446b326a33e and Node engine >=20. This is a pure JavaScript port; browser compatibility is separately checked through the real public component entry. The package's matcher source documents UTF-16 positions and decoded-width progress for empty matches.

Primary references: [RE2JS repository and usage](https://github.com/le0pard/re2js), [pinned matcher source](https://github.com/le0pard/re2js/blob/5535d1569fb21595721d57bcc8c18446b326a33e/src/Matcher.js), [pinned MIT license](https://github.com/le0pard/re2js/blob/5535d1569fb21595721d57bcc8c18446b326a33e/LICENSE), [RE2 safety/syntax](https://github.com/google/re2/blob/main/README.md). The lead approved this dependency before implementation; no registry publishing/change occurred.

## Validation

Final bounded contracts matrix:

`pnpm.cmd --filter @fluxiq/contracts exec vitest run src/fluxnode/json/tests src/fluxnode/data/tests src/fluxnode/type-schema/tests src/fluxnode/http/tests` -> **78/78 passed, 15 files, 4.89s**, after all diagnostic/event fixes. Cases include 12000-level values, 80KiB text, 10003-contributor schema roundtrip, deep const/enum/parser/operator refusals, exact event wire compatibility, deep event roundtrip, acyclic shared values, cycles/accessors/prototype keys and strict operation forms.

Core operation/service compatibility matrix:

`pnpm.cmd --filter fluxiq exec vitest run src/components/automation/data/processing/json/tests src/components/automation/data/processing/regex/tests src/components/automation/data/processing/tests/execute.test.ts src/components/automation/data/pipeline/tests src/framework/automation-service/service/pipelines/expression/tests src/framework/automation-service/service/pipelines/steps/tests src/framework/automation-service/service/pipelines/run/tests src/framework/automation-service/service/pipelines/compile/tests src/framework/automation-service/service/pipelines/map/tests src/framework/automation-service/service/pipelines/sinks/tests` -> **63/63 passed, 12 files, 25.34s**. This includes 100002 traversal matches, 10002+ record late-only matches and complete long/deep values, provenance/duplicates, unsupported/adversarial regex, safe aliases, strict pure admission and existing map/invocation/sink compatibility. The lead independently repeated 63/63 after the path/error changes in 23.30s. These runs precede the final contracts-only diagnostic/serializer expansion; Core source did not change afterward.

Public built browser proof:

`pnpm.cmd --filter fluxiq exec vitest run src/components/automation/data/processing/tests/browser-import.test.ts` -> **1/1 passed, 2.40s**, repeated after final contracts build. It bundles actual dist/components/automation/index.js for browser with zero external imports, rejects new processing runtime/framework/engine edges, and executes selection/regex in a VM where globalThis.process and globalThis.require are undefined. Only the three pre-existing pure runtime/interaction/{request,effect,index} modules are allowed from the whole public entry. The lead independently repeated the final contracts 78/78 and actual built public proof 1/1 after the class fix, with no review correction. It added the exact re2js browserPackages declaration after the earlier public proof. This is a portable package proof; no real browser was opened.

Package/output checks:

- `pnpm.cmd --filter @fluxiq/contracts check` -> final exit 0, 23.485s; `pnpm.cmd --filter @fluxiq/contracts build` -> final exit 0, 30.102s. Final contracts dist is stable.
- `pnpm.cmd --filter fluxiq check` -> exit 0, 179.787s before final contracts-only expansion; no worker cache writer remains. The lead owns the current dependency-aware final repeat.
- Incremental Core production/runtime-import emits, declaration rewrite and runtime identity all exited 0 at final versions before the contracts-only expansion. No clean full-build cache stamp was claimed. Core output source has not changed since.
- `node scripts/structure-audit.mjs --rule import-cycles --rule imports --rule web-vocabulary --rule statement-packing --rule naming --rule directory-files` -> final exit 0, 162 warnings, 625 baselined, after the class fix. No baseline changes.
- The lead's full audits before the final contracts expansion passed: Core 587 warnings/1747 baselined; downstream 266 warnings/580 baselined. Shared documentation/index/config changes are lead-owned. Final report/index and post-expansion acceptance remain lead gates.
- `git diff --check` -> exit 0 in both paired trees after the final report, with line-ending conversion warnings only.

Earlier failures were resolved, not treated as acceptance: the first full audit identified root-error barrel cycles (fixed by the focused errors barrel), unshipped selector names (approved rename to path/DataJsonPath/dataJsonPathSchema/json-path.ts), dependency declaration and stale lead index. The initial browser assertion failed despite a successful bundle because it forbade existing pure interaction declarations, allowed source aliases and inspected esbuild's lexical require shim. The approved test correction proves the actual built public entry and global state. The final depth probes exposed the diagnostic/encoder class fixed above. No failure was hidden by a cap or baseline growth.

## Limits And Handoff

Final lead acceptance: `pnpm.cmd --filter @fluxiq/contracts exec vitest run src/fluxnode/json/tests src/fluxnode/data/tests src/fluxnode/type-schema/tests src/fluxnode/http/tests` ->78/78 passed,4.62s. `pnpm.cmd --filter fluxiq exec vitest run src/framework/automation-service/service/pipelines/steps/tests src/framework/automation-service/service/pipelines/expression/tests` ->18/18 passed,9.81s. Built public-browser proof ->1/1 passed,1.51s. `pnpm.cmd --filter fluxiq check` ->exit0,fresh171.057s. `node scripts/structure-audit.mjs` ->Core passed587warnings/1747baselined; downstream passed266warnings/580baselined. No baseline growth or whole-suite acceptance.

Versions are lead-assigned fluxiq 0.60.0/contracts 0.28.0. This unit establishes complete pure-kernel behavior and preserves existing service entry points. Whole-Flow/data-graph execution, persistence, model tooling, source capture/feed integration and all existing storage/output caps outside these owners remain separate units. No full suites, provider calls, Lab/browser sessions or panel management ran. No git mutations or shared-document edits by this worker.

Outcome: Done
Changed: Core contracts data/JSON/type-schema/event-stream owners; portable processing kernels/public barrel; component pipeline adapters and service compatibility wrappers/tests; exact re2js dependency/lock; this report.
Validation: Commands and observed output above: contracts 78/78, Core 63/63, final built-browser 1/1, contracts check/build and selected structure rules passed. Lead independently repeated final 78/78 and 1/1; final Core check and affected pipeline repeat are lead-owned and active at handoff.
Not verified: Dependent canonical graph execution/admission, tools/persistence, complete browser Flow, real browser runtime or full suites.
Report: docs/working/full-page-model-input-plan/reports/t1108-pure-data-kernels.md
Notes: Source is frozen; no worker compiler/cache writer remains. Lead owns final audits/index refresh and git integration. No baseline growth.
