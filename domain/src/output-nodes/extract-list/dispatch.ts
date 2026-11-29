// Resolve a saved list read into its trusted output-dispatch effect. Complete
// source capture precedes read selection; host-owned recordSelection preserves
// explicit dedupe/order/limit for read outputs and loops. recordOutput.process
// remains answer-only. No infrastructure maxRecords survives this adapter.
// Schema reconciliation keeps safe source fields and records display columns
// separately. Paging/disclosure changes require explicit Flow actions.
import type { AutomationStudioFailureRecord } from "fluxiq/automation";
import { parseAutomationStudioRecordOutput } from "fluxiq/components/automation";
import type { AutomationNodeExecutionResult } from "fluxiq/components/automation";
import type { JsonObject, JsonValue } from "fluxiq/core";
import {
  WEB_AUTOMATION_EXTRACT_LIST_ANSWER_KEPT,
  WEB_AUTOMATION_EXTRACT_PAGE_TIMEOUT_MS,
  WEB_AUTOMATION_EXTRACT_REJECTED_SAMPLES_ALONE_ONLY,
  WEB_AUTOMATION_EXTRACT_REJECTED_SAMPLES_KEY,
  webAutomationExtractListPagesBeyondOne,
  webAutomationExtractListRequestValue,
  webAutomationExtractListReadSelection,
  type WebAutomationExtractListRequest
} from "../../actions/extraction";
import { webAutomationDeclaredColumnsRead } from "./declared-columns";
import { webAutomationDedupeLinkIdentity } from "./dedupe-link-identity";
import { webAutomationDerivedRecordOutput } from "./derived-record-output";
import { webAutomationExtractListOnePageRead } from "./one-page-read";
import { webAutomationReconciledRecordOutput } from "./reconciled-record-output";
import { webAutomationExtractListReferenceNow } from "./reference-now";
import { webAutomationRecordOutputIssues } from "./process-issues";
import { WEB_AUTOMATION_EXTRACT_LIST_RECORDS_PATH } from "./records-path";
import { webAutomationStoredColumnIssues, webAutomationStoredColumns, type WebAutomationStoredColumnName } from "./stored-columns";
import { webAutomationCompleteRecordOutput } from "./complete-record-output";

/**
 * The dispatch payload's fields beside `outputId`, or the node's refusal when its record output cannot be saved.
 * `droppedColumns` names the read's columns the declared schema dropped that nothing uses (`./declared-columns.ts`,
 * t877). It sits beside the payload, never in it, so the page and Core's dispatch effect never see it; the
 * resolver says it in the step log when the Flow is saved (`runtime/llm-evidence/plan-resolution/extraction/run-record-output.ts`).
 */
export type WebAutomationExtractListDispatch =
  | { ok: true; payload: JsonObject; droppedColumns?: string[] }
  | { ok: false; result: AutomationNodeExecutionResult };

/** Core's issue for a field asking to be encrypted, which nothing can do yet (`record_schema.encrypt_unavailable`). */
const ENCRYPT_UNAVAILABLE_ISSUE = "record_schema.encrypt_unavailable";

/**
 * `runStartedAt`, when the caller knows the run's start, is sent as the read's
 * `now` so its relative dates are judged at the instant Core judges them at run
 * end (`WebAutomationExtractListRequest.now`). A request that already carries a
 * `now` keeps it.
 */
export function webAutomationExtractListDispatch(nodeParameters: JsonObject, runStartedAt?: number): WebAutomationExtractListDispatch {
  const { recordOutput: authored, ...rest } = nodeParameters;
  if (isJsonObject(rest.extractList) && webAutomationExtractListPagesBeyondOne(rest.extractList.paginate)) return { ok: false, result: pagingRetiredRefusal() };
  const read = webAutomationExtractListRequestValue(rest.extractList);
  const stored = read === undefined ? undefined : webAutomationStoredColumns(authored, read);
  if (stored?.ok === false) return { ok: false, result: unreadColumnsRefusal(stored.unread, stored.columns) };
  const written = stored?.request ?? read;
  const identity = written === undefined ? undefined : webAutomationDedupeLinkIdentity(authored, written);
  const narrowed = identity === undefined ? undefined : webAutomationDeclaredColumnsRead(authored, identity);
  const request = narrowed?.request ?? identity;
  const intermediate = isJsonObject(authored) && authored.purpose === "intermediate";
  // A request that parsed was an object, as written, renamed or narrowed.
  const sent = narrowed !== undefined ? narrowed.request as unknown as JsonObject
    : identity !== undefined && identity !== written ? identity as unknown as JsonObject
    : stored?.renamed === true ? stored.request as unknown as JsonObject : rest.extractList as JsonObject;
  // A transient list has no collected answer on which minRows can run. Keep
  // its minimum on the actual read; all other collection processing still
  // reaches the strict intermediate contract and is refused there.
  const onePage = request === undefined ? undefined : intermediate ? intermediateOnePageRead(sent, request) : webAutomationExtractListOnePageRead(sent, request);
  const page = onePage === undefined ? rest : { ...rest, extractList: onePage.page };
  const timed = request !== undefined && leftDefault(page.timeoutMs) ? { ...page, timeoutMs: WEB_AUTOMATION_EXTRACT_PAGE_TIMEOUT_MS } : page;
  const parameters = webAutomationExtractListReferenceNow(withFlowAsks(timed, request), runStartedAt, request);
  const declared = authored === undefined || authored === null
    ? request === undefined ? undefined : webAutomationDerivedRecordOutput(request)
    : request === undefined ? withRecordsPath(authored) : webAutomationReconciledRecordOutput(authored, request, narrowed?.columns, narrowed?.shown);
  const timeout = commandTimeout(parameters.timeoutMs);
  const dropped = narrowed?.dropped.length ? { droppedColumns: narrowed.dropped } : {};
  if (declared === undefined) return { ok: true, payload: { parameters, ...timeout }, ...dropped };
  if (intermediate) {
    const original = parseAutomationStudioRecordOutput(webAutomationCompleteRecordOutput(declared));
    if (!original.ok) return { ok: false, result: recordOutputRefusal(original.issues, declared) };
  }
  const processed = webAutomationCompleteRecordOutput(withReadProcess(declared, onePage));
  const parsed = parseAutomationStudioRecordOutput(processed);
  if (!parsed.ok) return { ok: false, result: recordOutputRefusal(parsed.issues, processed) };
  // The parsed output is plain JSON; its type only spells the optional keys.
  const recordOutput = parsed.output as unknown as JsonObject;
  const recordSelection = request === undefined ? undefined : webAutomationExtractListReadSelection(request);
  return { ok: true, payload: { parameters, ...timeout, recordOutput, ...(recordSelection === undefined ? {} : { recordSelection: recordSelection as unknown as JsonObject }) }, ...dropped };
}

/** Keep the native minimum while mapping all collection processing through the normal reader. */
function intermediateOnePageRead(sent: JsonObject, request: WebAutomationExtractListRequest): ReturnType<typeof webAutomationExtractListOnePageRead> {
  const { minItems, ...withoutMinimum } = request;
  const onePage = webAutomationExtractListOnePageRead(sent, withoutMinimum);
  return minItems === undefined ? onePage : { ...onePage, page: { ...onePage.page, minItems } };
}

/**
 * A list read's parameters asking for only the rows it kept (`answer:
 * "kept"`), and for the rows each condition removed by itself when it has
 * conditions and does not already say; a value that is not a read, as it is.
 * The draft's replay asks with this too
 * (`runtime/llm-evidence/node-run/replay.ts`, t194 w55), so the judge of a
 * build's test is shown what a playback's judge is.
 */
export function webAutomationExtractListAloneRowsAsked(parameters: JsonObject): JsonObject {
  return withFlowAsks(parameters, webAutomationExtractListRequestValue(parameters.extractList));
}

/** The parameters a Flow's read is sent with: only the rows it kept, and the rows each condition removed by itself (see the header). */
function withFlowAsks(parameters: JsonObject, request: WebAutomationExtractListRequest | undefined): JsonObject {
  if (request === undefined || !isJsonObject(parameters.extractList)) return parameters;
  const asked = { ...parameters, extractList: { ...parameters.extractList, answer: WEB_AUTOMATION_EXTRACT_LIST_ANSWER_KEPT } };
  if (!request.where?.length || Object.hasOwn(parameters, WEB_AUTOMATION_EXTRACT_REJECTED_SAMPLES_KEY)) return asked;
  return { ...asked, [WEB_AUTOMATION_EXTRACT_REJECTED_SAMPLES_KEY]: WEB_AUTOMATION_EXTRACT_REJECTED_SAMPLES_ALONE_ONLY };
}

/** Add the read minimum without changing authored answer processing or read selection. */
function withReadProcess(declared: JsonValue, onePage: ReturnType<typeof webAutomationExtractListOnePageRead> | undefined): JsonValue {
  if (onePage === undefined || !isJsonObject(declared)) return declared;
  const authored = declared.process;
  if (authored !== undefined && !isJsonObject(authored)) return declared;
  const process: JsonObject = { ...authored, ...(onePage.process as JsonObject | undefined) };
  const { process: _process, ...output } = declared;
  return Object.keys(process).length > 0 ? { ...output, process } : output;
}

/**
 * The node's refusal of a read that goes through pages by itself. It names the
 * loop that does that now, which is also what a repair has to build.
 */
function pagingRetiredRefusal(): AutomationNodeExecutionResult {
  const code = "web.extract_list.paginate_retired";
  const failure: AutomationStudioFailureRecord = {
    category: "graph_validation_or_unknown_node",
    code,
    retryable: false,
    stage: "dispatch"
  };
  return {
    status: "failed",
    route: "failed",
    effects: [],
    outputs: { error: { code } },
    message: "This step used to go through pages by itself; the Flow now needs a Next page step and a repeat.",
    failure
  };
}

function isJsonObject(value: JsonValue | undefined): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function leftDefault(timeoutMs: JsonValue | undefined): boolean {
  return timeoutMs === undefined || timeoutMs === WEB_AUTOMATION_EXTRACT_PAGE_TIMEOUT_MS;
}

/** The node's timeout as the dispatch's own, which is how long Core waits for the read: a positive finite number, or nothing. */
function commandTimeout(timeoutMs: JsonValue | undefined): { timeoutMs?: number } {
  return typeof timeoutMs === "number" && Number.isFinite(timeoutMs) && timeoutMs > 0 ? { timeoutMs } : {};
}

function withRecordsPath(authored: JsonValue): JsonValue {
  if (typeof authored !== "object" || authored === null || Array.isArray(authored) || Object.hasOwn(authored, "recordsPath")) return authored;
  return { ...authored, recordsPath: WEB_AUTOMATION_EXTRACT_LIST_RECORDS_PATH };
}

/** How much of a column list one failure sentence holds (Core bounds `expected` and `actual`). */
const FAILURE_SENTENCE_MAX = 900;

/**
 * The node's refusal of a record output naming columns its read does not read
 * (`./stored-columns.ts`): Core's `record_output.invalid`, with the names and
 * the read's columns said in `expected` and `actual`, which reach the model's
 * trial feedback. Submit refuses the same names (`plan-resolution`), so a Flow
 * built through it never arrives here; a Flow saved before t489 can.
 */
function unreadColumnsRefusal(unread: readonly WebAutomationStoredColumnName[], columns: readonly string[]): AutomationNodeExecutionResult {
  const code = "record_output.invalid";
  // `{code, field, valid}` each, the one shape Core's trial feedback reads (`./stored-columns.ts`).
  const issues = webAutomationStoredColumnIssues(unread, columns) as unknown as JsonObject[];
  const failure: AutomationStudioFailureRecord = {
    category: "graph_validation_or_unknown_node",
    code,
    retryable: false,
    stage: "dispatch",
    expected: bounded(`recordOutput names only columns the read reads: ${columns.join(", ")}`),
    actual: bounded(`recordOutput names columns the read does not read: ${unread.map((name) => name.written).join(", ")}`)
  };
  return {
    status: "failed",
    route: "failed",
    effects: [],
    outputs: { error: { code, issues } },
    message: "Save extracted records names columns the list does not read, so the list was not read.",
    failure
  };
}

function bounded(sentence: string): string {
  return sentence.length <= FAILURE_SENTENCE_MAX ? sentence : `${sentence.slice(0, FAILURE_SENTENCE_MAX - 3)}...`;
}

/**
 * The node's refusal of a record output Core's parser refuses: Core's codes,
 * each as `{code, field?, valid?}` read from the output it refused
 * (`./process-issues.ts`, t510), the one shape `./stored-columns.ts` gives.
 */
function recordOutputRefusal(issues: readonly string[], output: JsonValue): AutomationNodeExecutionResult {
  const encryptUnavailable = issues.includes(ENCRYPT_UNAVAILABLE_ISSUE);
  const code = encryptUnavailable ? "record_output.encrypt_unavailable" : "record_output.invalid";
  const failure: AutomationStudioFailureRecord = {
    category: "graph_validation_or_unknown_node",
    code,
    retryable: false,
    stage: "dispatch"
  };
  return {
    status: "failed",
    route: "failed",
    effects: [],
    outputs: { error: { code, issues: webAutomationRecordOutputIssues(issues, output) as unknown as JsonObject[] } },
    message: encryptUnavailable
      ? "Save extracted records asks to encrypt a field, which is not available yet, so the list was not read."
      : "Save extracted records is not a valid record output, so the list was not read.",
    failure
  };
}
