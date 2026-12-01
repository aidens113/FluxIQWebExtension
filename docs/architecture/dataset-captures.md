# Complete browser dataset captures

Browser data reads retain private originals independently of model presentation
and answer selection. `web.dom.extract_hierarchy` captures a published container;
legacy `web.dom.extract` and `web.dom.extract_list` retain their value/row
semantics through complete private captures. Every dispatched data read requires
`metadata.datasetCaptureRequired=true`. A missing authorized writer, unavailable
storage, unfinished capture or unenforceable privacy exclusion fails the read.

Core owns neutral immutable storage, command authorization, framing, digests and
project lifecycle. The browser/domain owns `web.hierarchy.v1`, legacy field
reading and interpretation of browser boundaries. Core does not parse DOM nodes,
selectors, tags or field-map semantics. The paired storage contract is documented
in the paired Core document `docs/architecture/automation-studio/dataset-captures.md`.

## Original and logical record formats

`web.hierarchy.v1` has one framed JSON object per matched root occurrence:
`{format, occurrence, rootId, nodes, coverage}`. `rootId` is zero; node IDs index
the `nodes` array. Ordered child references preserve mixed text/element order.
Open shadow roots, slots, template contents and accessible frame documents are
separate graph boundaries. Exact safe attributes, whitespace, hidden loaded
content and safe live control state remain available privately. Duplicate root
occurrences remain distinct; one container can contain thousands of descendants.

The new hierarchy node uses this same capture as its `recordsCapture`, exposing
complete root graph objects on its `records` port, labelled **Root graphs**.
Its receipt `recordCount` counts root occurrences. It is neither a descendant
count nor an inferred list-item count.

Legacy list reads first capture every safe matched loaded root before visibility,
field projection, conditions, dedupe, sorting, requested limits or output columns.
Distinct external group/header contexts used by field or condition resolution
are also retained and observed; their additional source occurrences are not
logical item rows.
A second `web.records.v1` capture has one complete JSON object per qualified
logical source row, before deliberate read dedupe/order/limit. Existing visibility
and `where` semantics apply only to this derived row stream; the original graph
still contains hidden, rejected and duplicate occurrences. Scalar reads use one
logical record `{value: <complete value>}`. No full value/row array travels inline
as a gateway result.

These counts stay distinct:

| Count | Meaning |
| --- | --- |
| Hierarchy receipt `recordCount` | Captured root occurrences |
| Logical receipt `recordCount` | Qualified source rows before read selection |
| Extraction `recordCount` / preview `selectedCount` | Intentionally selected read outputs |
| Preview `sampledCount` | Inline presentation values, currently zero |

## Trusted command and reader capabilities

The content runtime obtains its writer from `contentDatasetCapture(commandId)`
inside the authenticated execute-action context. Dataset/source names come from
the server grant; producers add only their domain schema key. Ownership never
comes from model parameters, page state or a client-selected project/run scope.
Multiple original/derived captures can share one live command grant.

Only the server-settled top-level `ClientGatewayActionResult.payload.datasetCaptures`
is authoritative for the current command. Browser claims are checked/replaced by
Core. Domain adapters discard legacy nested capture claims, obsolete inline
`extracted` values beside canonical captures, and all client JSON `recordSelection`
claims before wrapping results. A reference must occur in the
same authoritative receipt list and agree with the authorized project reader.
A valid same-project capture from another command does not establish current
command authority.

Saved dispatch lifts canonical `recordsCapture` and `datasetCaptures` beside its
nested result, at attempt `outputs.result.recordsCapture` and
`outputs.result.datasetCaptures`. A trusted command-context owner or actual
evidence-build scope supplies the project reader. Missing/conflicting scope is
refused; client focus and model project fields supply no permission.

Core verifies complete framed JSON objects and their sequence/count/digests
before exposing rows to execution. Complete records and selected output aliases
use Core's private capture-data capability, with non-enumerable values and an
opaque token through result wrappers. JSON/model/log projection retains only
receipts, references and labelled presentation metadata. Restart hydration uses
the stored canonical references, not a model sample.

Raw read attachments carry an explicit trusted `read` stage in that opaque
capability. Host processing can attach a `processed` stage for token-based output
inspection. Lineage alone and client JSON never grant processed disclosure.

## Read selection and answer processing

`selection: {version: 1, limit: N}` explicitly declares a read-output limit.
Read dedupe, sort and limit run in that order against the full logical source.
The trusted native effect carries neutral `recordSelection`; the generic saved
action path carries the equivalent sealed private capability. Client result
fields never grant that declaration. Conflicting trusted declarations fail.

The private source remains complete while the read's `records` output/loop alias
contains its intentional selection. `recordOutput.process.limit` shapes only the
answer and does not newly limit loop inputs. Ordinary `process.columns` omissions
do not remove originals or retained safe helper fields. Deprecated
`recordOutput.maxRecords` is ignored regardless of its number.

Omitted legacy `maxItems` had no persisted default: its old runtime1000 limit is
removed. Unambiguous explicitly declared legacy limits remain compatible. Old
normalization clamped supplied limits to1000 without recording their original
value; a persisted `maxItems: 1000` without a versioned selection is therefore
rebuild-required. Fresh authoring resolution records the versioned selection,
including an actual requested1000. Persisted Flows are not silently rewritten.

## Privacy, consistency and coverage

Sensitive-field policy and explicit `handling: "exclude"` are applied to source
nodes/attributes before bytes reach the writer. Resolved masks also constrain
derived text, attribute and live-state aliases: an included container text field
cannot retain a separately excluded child. An exclusion that cannot be resolved
or enforced fails closed. Ordinary omitted answer columns are not privacy masks.

One outer source observer/live-control/privacy baseline spans original capture,
field reading and derived row capture. DOM, frame, composed-ancestor policy or
silent control-state changes fail the read. Completed originals remain immutable;
unfinished derived bytes retain an explicit failed/incomplete receipt.

List membership and external field-source resolution are reused while the DOM
stays unchanged. A separate document observer invalidates that resolution on
attribute, child or text changes; pending records are drained synchronously.
Phase boundaries re-resolve the full source. Pseudo-selector requests also
re-resolve after every asynchronous yield because live properties can change
membership without a mutation record. Each check drains mutation records and
encountered inputs revalidate their current privacy protection. Global frame,
control-state and privacy scans coalesce within synchronous work and are forced
at actual writes, asynchronous yields and phase boundaries. A post-finish source
change fails the read without rewriting its already immutable finished receipt.
This bounds redundant synchronous field-phase scans; full verification still
costs controls multiplied by asynchronous writes, so it is not a claim of linear
whole-capture scaling or an overall speedup.

Capture covers currently loaded roots, not unvisited pages or unloaded content.
Unknown closed-shadow capability is labelled not observable; actual inaccessible
frames/unsupported sources report incomplete coverage. Protected exclusions are
reported separately from source gaps and byte-integrity failures.

Captured reads never implicitly scroll, page or click to materialize more data.
A readable legacy `discloseText: true` request remains valid without a click.
When complete reading actually requires opening content, the read directs an
explicit disclosure/paging Flow action and rebuild. Bounded chunks constrain one
transport/work unit, never total records, node depth or value length.

## Model presentation and authoring gate

The client's read preview on the wire is metadata-only: `sampledCount: 0`,
explicit source/count kind, total and omitted counts, and selected count where
applicable. The domain rebuilds it for the model (t1122,
`domain/src/runtime/llm-evidence/node-run/read/row-preview.ts`): `values` are
the rows the read returns to the Flow (its selected rows where it selected, else
every captured row), read from the private capture the domain attached to the
trusted answer, in order and whole, while their estimated tokens fit the
model-view allowance the page view uses (20,000 estimated tokens by default,
`page-view/lean/allowance.ts`; Core's UTF-8 bytes / 3 estimator). A row that
does not fit ends the preview; nothing is cut inside a row. `sampledCount` and
`omittedCount` say how many were and were not shown, `estimate` names the
allowance and the estimate as estimates, and a `note` says, when rows were left
out, that every row is captured and passed on whole. This is the user's
2026-11-28 rule: "show a full list while it fits", only in what the model sees.
Each shown row passes the read screen (denied keys left out, credential-shaped
strings withheld), and the shown-address rule counts the addresses those rows
hold, so the model may follow a link only a shown row carries. No fixed
first-eight rows, character cap or depth cap substitutes for the token
allowance, and none of it reaches the capture, the Flow's rows, replay or a saved
result. Processed-output inspection remains Core's token-based presentation,
separate from full computational inputs.

Captured payloads remove obsolete rejected-row and kept-value hints before
summary readers inspect them; the browser no longer collects rejected rows
(t1106), and per-condition rejected counts remain. t1122 removed what was left
of the request: no command asks for `rejectedSamples` (neither an exploring
read nor a Flow's `"alone"`), the list reader has no `sampleRejected` option,
the continued-read checkpoint carries no samples, observations or marks, and the
item-offer marks module is gone. The domain's readers of those members stay,
for recordings made before t1106 that the offline engine still replays. Model projection admits only
canonical references, receipts, counts, coverage, the preview above and a
validated pager place. Unknown client fields and getters cannot supply model
evidence; complete private values remain available to execution and authorized
processing.

The hierarchy action is registered and exposes complete graphs for saved/replayed
execution. Legacy list authoring remains available until generic array expansion,
JSON access and useful processed-output inspection can turn those graphs into
semantic item records. That phase5 gate is still pending; a successful root graph
read alone does not establish complete new list-task authoring. Installed-browser
and full transport/processing acceptance are tracked separately from unit checks.
