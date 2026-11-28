Role: Heavy implementation worker; gpt-6.1-sol max. No spawning, git mutations or shared-document edits.
Goal: phase5 unitA, reusable pure data kernels and JSON/regex operations, preserving existing pipeline behavior and dependency direction.
Tree: C:/Users/osrs_/FluxStuff/fxwork/t1108/!FluxIQ; downstream sibling report-only.
Read paired Current State and reports/phase5-data-graph-discovery.md unitsA/B; skip unrelated history.
Start only after lead confirms task setup/build complete; until then inspect/propose interfaces only, no package/source mutation.
First return exact portable kernel/type exports and new operation schemas for lead interface freeze; then implement the agreed unit.
Own contracts/src/fluxnode/data/{expression,step,index}.ts and directly required parse/types/tests for new data operations.
Own new fluxiq/src/components/automation/data/processing/** plus owning public barrels; propose another neutral low layer if existing architecture requires it.
Own service/pipelines/expression/**, pure steps/{filter,transform,dedupe,sort,limit,aggregate,join,validate}-step.ts and their owning tests/barrels for reuse through the neutral kernels.
Own new pipeline steps/{json-select,expand,regex}-step.ts and direct dispatch/validation wiring; propose exact extra owners before editing them.
Approved: components/data/pipeline/{source-node,step-node,node-context,node-records}; service/pipelines/{errors,rejected-error,types}, steps/{derive-record,key-of,index}, run/execute-step and direct tests.
Approved: contracts/fluxnode/json/{canonical,equal,value} and tests, iterative source validation/serialization/equality preserving semantics, cycles refused; deprecated source-depth constant stays compatible, authored AST bounds remain.
Approved: contracts/fluxnode/data/lineage.ts and tests remove source contributor64/pointer1024 caps; preserve all contributor provenance and deprecated limit export compatibility without truncation.
Approved reachable-depth fixes: type-schema/{validate,parse}.ts, data/expression.ts, focused describeJsonValue helper and adjacent tests; full canonical diagnostics for valid JSON and explicit non-JSON refusal descriptions.
Approved http/event-stream.ts encoder/tests and coherent neutral iterative serialization helper as needed: accepted deep output events roundtrip without stack overflow; preserve ordinary wire/undefined-optional semantics, no source truncation.
Frozen: ProcessingRecord/Context, original PipelineError/RejectedError identities with Processing aliases, existing expression exports, restricted PureDataStep/executePureDataStep; public fluxiq/components/automation reexports.
Frozen: json_select path (DataJsonPath/dataJsonPathSchema) own key/index/each/descendants emits parent-preserving matches (missing zero, null one); expand emits array items with optional index, nonarray error. Approved focused processing/errors barrel avoids value-import cycles; public error aliases stay identical.
Frozen: regex from/pattern/unique i,m,s flags/mode first or all/as; {matched,matches:[{text,start,end,groups,named}]}, unmatched groups null, no-match empty; prove UTF16 offsets and deterministic zero-width progress.
Never make engine/components import framework services. Move reusable pure expression/step implementations down coherently, preserve existing service wrappers/public imports and behavior.
Do not move or expose callback transforms, external dataset/Flow reads, map-to-Flow, sinks, host dispatch or arbitrary execution as pure capabilities.
Required reusable operations: expression AST returning JSON, filter, derive/rename, dedupe, stable sort, explicit limit, group/count, join, generic JSON select/traverse/array expansion and regex extraction.
Preserve all input records/values; no implicit row, byte, string, depth or contributor truncation. Intentional operator selection stays explicit and sources remain untouched.
Traversal is iterative and own-property-only; preserve missing/null distinctions and object/primitive/empty arrays, duplicate order and prototype-named own keys safely.
Regex uses exact re2js2.10.0 (registry verified bylead), a pure-JS RE2 port; no native RegExp fallback for unsupported syntax.
Primary references: https://github.com/le0pard/re2js and https://github.com/google/re2/blob/main/README.md . Record version/license and browser/runtime compatibility proof.
Dependency edits allowed only re2js in packages/fluxiq/package.json and resulting pnpm-lock.yaml; lead owns package version bumps.
Propose regex flags, first/all matching, group/no-match/invalid semantics explicitly; no callback replacements, eval, Function or model-authored code.
Keep authored-program syntax validation distinct from source-size completeness; reject invalid programs explicitly instead of shortening data.
Preserve deterministic reference time, stable order, excluded-field handling and existing exact transform/filter/join contracts.
Do not edit canonical graph runner/admission, saved resultDataGraph holder, model tools/prompts, source capture/private helpers, feed/loops, or downstream runtime.
Those are separate dependent units; this unit does not claim whole-Flow or data-graph acceptance.
Acceptance: all owning existing pure step/expression tests, new operators on generic JSON,10002+rows/late-only match,80KiB values/deep JSON, invalid/missing/empty/prototype cases.
Acceptance: RE2 unsupported syntax refuses, adversarial nested repetitions finish, Unicode/captures/empty matches are deterministic; no field mutation or source loss.
Run narrow owner tests and affected package typechecks only on frozen sources; public component import/browser bundle proof guards Node-only leakage.
No full suites, model/provider calls, browser/Lab runs, panel management or baseline expansion.
Report downstream docs/working/full-page-model-input-plan/reports/t1108-pure-data-kernels.md; include exact changes/checkcommands/limits.
Return Outcome/Changed/Validation/Not verified/Report/Notes (at most three note lines).
