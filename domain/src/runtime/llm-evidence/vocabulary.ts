// The closed sets this module puts on the wire: the evidence tool ids it
// offers, and the result codes it emits. Both exist as runtime values, not
// only as types, because a consumer outside this package has to enumerate them
// -- `packages/test-runner` filters its sanitized diagnostic by exactly these
// sets, and while they were hand-maintained both halves drifted: the tool
// allowlist omitted `web.reveal_safe` (now `web.press_control`), so every such step was silently
// dropped, and the result-code list omitted `web.action.rejected.no_progress`.
//
// Each vocabulary type is now derived from its value rather than declared
// beside it, so the set is exhaustive by construction and a code that is added
// here cannot fail to appear in the set a consumer derives.

import { AUTOMATION_STUDIO_LLM_RUN_NODE_TOOL_ID } from "fluxiq/automation";
import { WEB_LLM_TOOL_REJECTION_CODES, type WebLlmToolRejectionCode } from "./tool-rejection";

/**
 * The verb that runs a node of the library, named by Core rather than here.
 *
 * It is Core's because the argument shape is Core's: the call names a node of
 * the registry and carries that node's own parameters, and Core both builds the
 * declaration and reads the step back out of the draft
 * (`AS/runtime/llm/node-tools/`). Restating the id would be one more place for
 * the two halves of one call to drift apart.
 */
export const WEB_LLM_RUN_NODE_TOOL_ID = AUTOMATION_STUDIO_LLM_RUN_NODE_TOOL_ID;

/**
 * Every tool id this domain puts on the wire.
 *
 * One is offered today: `web.show_more`, which shows another token-sized range
 * of a list the current view shortened (t1103). The build acts on a page
 * through Core's `core.run_node`, which runs whichever node of the library the
 * call names -- the exploratory verbs and the Flow's nodes were made the same
 * thing on 2026-09-22 -- and a list read detects its own list. Every look is
 * retired (user, 2026-11-28: "remove the look action entirely"):
 * `web.detect_repeating_structure`, `web.find_on_page` (page-diff D15) and
 * `web.describe_element` are answered `web.look.retired` (`./tools.ts`).
 *
 * The retired ids stay in the list. It is read by `packages/test-runner`
 * to decide which recorded steps of a run it may show, and a run recorded
 * before this change still names them; dropping them would silently blank those
 * steps, which is the exact defect this list was made exhaustive to prevent.
 */
export const WEB_LLM_EVIDENCE_TOOL_IDS = [
  WEB_LLM_RUN_NODE_TOOL_ID,
  "web.detect_repeating_structure",
  "web.inspect_current_page",
  "web.navigate_same_origin",
  "web.press_control",
  "web.enter_field",
  "web.find_on_page",
  "web.describe_element",
  "web.show_more"
] as const;

export type WebLlmEvidenceToolId = (typeof WEB_LLM_EVIDENCE_TOOL_IDS)[number];

export const WEB_LLM_DETECT_STRUCTURE_TOOL_ID = WEB_LLM_EVIDENCE_TOOL_IDS[1];
/** Retired 2026-09-22, when the library's own nodes became what a build runs. Kept so a recorded run still reads. */
export const WEB_LLM_INSPECT_TOOL_ID = WEB_LLM_EVIDENCE_TOOL_IDS[2];
export const WEB_LLM_NAVIGATE_TOOL_ID = WEB_LLM_EVIDENCE_TOOL_IDS[3];
export const WEB_LLM_PRESS_TOOL_ID = WEB_LLM_EVIDENCE_TOOL_IDS[4];
export const WEB_LLM_ENTER_FIELD_TOOL_ID = WEB_LLM_EVIDENCE_TOOL_IDS[5];
/**
 * Retired (page-diff D15, user 2026-11-25: "completely drop the search command"): the search of the whole page. Kept in the
 * list like the other retired ids, so a run recorded before still reads (`packages/test-runner`), and offered by nothing
 * once `./tools.ts` stops registering it. The full-page request shows hidden elements and attributes now.
 */
export const WEB_LLM_FIND_ON_PAGE_TOOL_ID = WEB_LLM_EVIDENCE_TOOL_IDS[6];
/** Retired with every look (user, 2026-11-28): one element described in full (t223). Kept so a recorded run still reads. */
export const WEB_LLM_DESCRIBE_ELEMENT_TOOL_ID = WEB_LLM_EVIDENCE_TOOL_IDS[7];

/** An observation succeeded: evidence was captured and nothing on the page moved. */
export const WEB_LLM_INSPECT_RESULT_CODE = "web.inspect.succeeded" as const;
/** A tool that changes the page succeeded, and the evidence is from after the change. */
export const WEB_LLM_ACTION_RESULT_CODE = "web.action.succeeded" as const;
/** A repeating structure was detected and an extraction handle issued for it; nothing on the page moved. */
export const WEB_LLM_STRUCTURE_RESULT_CODE = "web.structure.detected" as const;

const REJECTION_RESULT_CODE_PREFIX = "web.action.rejected.";

export type WebLlmToolRejectionResultCode = `web.action.rejected.${WebLlmToolRejectionCode}`;

/** The result code a deliberate refusal reports. The only place the prefix is written. */
export function webLlmToolRejectionResultCode(code: WebLlmToolRejectionCode): WebLlmToolRejectionResultCode {
  return `${REJECTION_RESULT_CODE_PREFIX}${code}` as WebLlmToolRejectionResultCode;
}

export type WebLlmEvidenceResultCode =
  | typeof WEB_LLM_INSPECT_RESULT_CODE
  | typeof WEB_LLM_ACTION_RESULT_CODE
  | typeof WEB_LLM_STRUCTURE_RESULT_CODE
  | WebLlmToolRejectionResultCode;

/** Every result code a tool execution can carry: the three successes, and one per rejection. */
export const WEB_LLM_EVIDENCE_RESULT_CODES: readonly WebLlmEvidenceResultCode[] = Object.freeze([
  WEB_LLM_INSPECT_RESULT_CODE,
  WEB_LLM_ACTION_RESULT_CODE,
  WEB_LLM_STRUCTURE_RESULT_CODE,
  ...WEB_LLM_TOOL_REJECTION_CODES.map(webLlmToolRejectionResultCode)
]);
