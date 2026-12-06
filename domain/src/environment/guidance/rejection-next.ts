/** Structured refusal context produced when a `web-automation.*` call is refused. */
export interface WebRejectionContext {
  readonly errorCode?: string;
  readonly rejectionReason?: string;
  readonly action?: string;
  readonly params?: Readonly<Record<string, unknown>>;
  readonly availableOptions?: readonly string[];
  readonly coveringLayerId?: string;
}

const UNKNOWN_NODE_RE = /\b(unknown|missing|stale)\b.*\b(node|target|control|id)\b|\bnot shown in\b/iu;
const COVERED_RE = /\bcovered(?:\s*by)?\b|obscured|intercept/iu;
const OPTIONS_RE = /\boptions?\b/iu;
const COLUMN_RE = /\bcolumns?\b|\bschema\b/iu;
const CONSEQUENCE_RE = /\bconsequen/iu;
const NAVIGATE_RE = /\b(navigate|address|url|scope)\b/iu;

function formatOptionsSuffix(options: readonly string[] | undefined): string {
  if (!options || options.length === 0) return "";
  const shown = options.map((item) => JSON.stringify(item)).join(", ");
  return ` Listed options include ${shown}.`;
}

/** Deterministic next-step recovery sentence for refused `[n...]` / `web-automation.*` calls. */
export function webEnvironmentRejectionNext(context: WebRejectionContext): string {
  const action = context.action ?? "";
  const reason = context.rejectionReason ?? "";
  const code = context.errorCode ?? "";

  if (context.coveringLayerId || COVERED_RE.test(reason) || COVERED_RE.test(code)) {
    const layerRef = context.coveringLayerId ? `[${context.coveringLayerId}]` : "the covering layer";
    return `Act on a dismiss or way-out [n...] control inside ${layerRef} before retrying the covered control.`;
  }

  if (action === "web-automation.select" || action === "select" || OPTIONS_RE.test(reason)) {
    return `Inspect the control's shown options attribute in the current view and call web-automation.select with one exact listed option.${formatOptionsSuffix(context.availableOptions)}`;
  }

  if (action === "web-automation.read_list" || action === "read_list" || COLUMN_RE.test(reason)) {
    return "Target a shown list [n...] that offers web-automation.read_list and keep only its declared output columns.";
  }

  if (UNKNOWN_NODE_RE.test(reason) || UNKNOWN_NODE_RE.test(code)) {
    return "Read the latest view lines and pass an exact shown [n...] control id without brackets.";
  }

  if (action === "web-automation.read" || action === "read") {
    return "Pass either target (a shown [n...] id) or fields ([{ name, target?, fallback? }]) to web-automation.read, never neither or both.";
  }

  if (action === "web-automation.navigate" || action === "navigate" || NAVIGATE_RE.test(reason)) {
    return "Pass an in-scope http or https address shown on the current page or previously visited in this session, or activate a shown link control instead.";
  }

  if (action === "web-automation.wait_for_text" || action === "wait_for_text") {
    return "Check whether the expected text is already on the current page before calling web-automation.wait_for_text.";
  }

  if (action === "web-automation.next_page" || action === "next_page") {
    return "Check whether the list offers next_page with an enabled control on the current view before paging further.";
  }

  if (CONSEQUENCE_RE.test(reason) || CONSEQUENCE_RE.test(code) || code.includes("permission")) {
    return "Declare accurate consequences for web-automation.click, web-automation.keypress, web-automation.dialog, or web-automation.type with submit true (use [] for read-only search or filter submissions, never send_or_publish).";
  }

  return "Inspect the current page view lines and choose a valid shown [n...] control and web-automation action.";
}
