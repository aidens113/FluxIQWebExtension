import { WEB_AUTOMATION_NODE_ACTION_EFFECT, WEB_AUTOMATION_SUBMIT_PARAMETER, WEB_AUTOMATION_NEW_TAB_PARAMETER } from "../actions/action-effect";
import type { AutomationNodeParameter, AutomationNodePort } from "fluxiq/components/automation";
import type { AutomationStudioNodeDefinition } from "fluxiq/components/automation";
import { WEB_AUTOMATION_DOMAIN_ID } from "../constants";
import { WEB_AUTOMATION_ACTION_CONSEQUENCE_DECLARATION } from "../actions/consequence-declaration";
import { webAutomationActionDefinitions } from "../actions/schemas";
import type { WebAutomationActionDefinition } from "../actions/schemas";
import type { WebAutomationActionType } from "../actions/types";
import {
  WEB_AUTOMATION_EXTRACT_DESCRIPTION,
  WEB_AUTOMATION_EXTRACT_TAGS,
  WEB_AUTOMATION_EXTRACT_VALUE_PORT,
  webAutomationExtractReadParameter
} from "./extract";
import {
  WEB_AUTOMATION_EXTRACT_LIST_DESCRIPTION,
  WEB_AUTOMATION_EXTRACT_LIST_RECORDS_PATH,
  WEB_AUTOMATION_EXTRACT_LIST_ROWS_ORDER,
  WEB_AUTOMATION_EXTRACT_LIST_TAGS,
  webAutomationExtractListParameters
} from "./extract-list";
import {
  WEB_AUTOMATION_NEXT_PAGE_DESCRIPTION,
  WEB_AUTOMATION_NEXT_PAGE_ENDED_PORT,
  WEB_AUTOMATION_NEXT_PAGE_TAGS,
  webAutomationNextPageParameters
} from "./next-page";
import { WEB_AUTOMATION_HOVER_DESCRIPTION, WEB_AUTOMATION_HOVER_TAGS } from "./hover";
import { WEB_AUTOMATION_FRAME_PARAMETERS } from "./frame-parameters";
import { WEB_AUTOMATION_HIERARCHY_DESCRIPTION, WEB_AUTOMATION_HIERARCHY_RECORDS_PORT } from "./extract-hierarchy";

const controlInput: AutomationNodePort = { id: "in", label: "In", valueType: "signal", role: "control" };
const outputPorts: AutomationNodePort[] = [
  { id: "success", label: "Success", valueType: "any", role: "success" },
  { id: "failed", label: "Failed", valueType: "any", role: "failure" }
];

/**
 * The port a later node is wired to for the rows an output saved: the one
 * Core's `builtin.policy.action` and a recording-derived definition declare
 * (Core K3). Core's capture writes `outputs.records` after the dispatch, and a
 * node can only be wired to a port its definition declares, so an output that
 * saves rows declares it -- exactly the outputs that say where their records are.
 */
const recordsPort: AutomationNodePort = { id: "records", label: "Records", valueType: "array", role: "data" };

/**
 * The row a For Each pass is on, for a node that acts on one element (t195).
 * Core puts the loop's current item here -- one validated record of an
 * extraction, field key to string -- when the node is in the loop's body, and
 * `native-runtime.ts` scopes the node's recorded target to that row. Without it
 * every pass acts on the element the build recorded, which is one card, so a
 * loop over twelve results pressed the first result's control twelve times.
 * Optional: outside a loop nothing arrives and the node runs as recorded.
 */
const itemInput: AutomationNodePort = { id: "item", label: "Item", valueType: "any", role: "data", required: false };

/**
 * Where in an action's result the page puts a list of records, which Core's
 * record capture and proposal lift read (CD19). Only the list extraction
 * returns records; `./extract-list/records-path.ts` says why the path has two
 * segments and why `web.dom.extract` declares none.
 */
const recordsPathByOutput: Partial<Record<WebAutomationActionType, string>> = {
  "web.dom.extract_list": WEB_AUTOMATION_EXTRACT_LIST_RECORDS_PATH
};

/**
 * What a model building a Flow reads about an output beyond the action's own
 * label and description (`./extract-list/catalog-text.ts`,
 * `./next-page/catalog-text.ts`, `./extract/catalog-text.ts`). Only the list
 * extraction, the next page and the single-value read have a request whose
 * shape the catalog cannot otherwise show, or an output a later step reads.
 */
const catalogTextByOutput: Partial<Record<WebAutomationActionType, { description: string; tags: readonly string[] }>> = {
  "web.dom.extract_hierarchy": { description: WEB_AUTOMATION_HIERARCHY_DESCRIPTION, tags: ["extract", "container", "hierarchy", "data"] },
  "web.dom.extract": { description: WEB_AUTOMATION_EXTRACT_DESCRIPTION, tags: WEB_AUTOMATION_EXTRACT_TAGS },
  "web.dom.extract_list": { description: WEB_AUTOMATION_EXTRACT_LIST_DESCRIPTION, tags: WEB_AUTOMATION_EXTRACT_LIST_TAGS },
  "web.dom.next_page": { description: WEB_AUTOMATION_NEXT_PAGE_DESCRIPTION, tags: WEB_AUTOMATION_NEXT_PAGE_TAGS },
  "web.dom.hover": { description: WEB_AUTOMATION_HOVER_DESCRIPTION, tags: WEB_AUTOMATION_HOVER_TAGS }
};

/** Secondary operations the action supports, declared independently of its authoring help. */
const operationTagsByOutput: Partial<Record<WebAutomationActionType, readonly string[]>> = {
  "web.dom.check": ["select"],
  "web.dom.type": ["submit"],
  "web.browser.tab": ["open"]
};

/**
 * The outputs an action routes down besides `success` and `failed`, each named
 * by the word its result's `route` carries (contract C1). Only the next page
 * has one: `ended`, when the list has no next page.
 */
const branchPortsByOutput: Partial<Record<WebAutomationActionType, readonly AutomationNodePort[]>> = {
  "web.dom.next_page": [WEB_AUTOMATION_NEXT_PAGE_ENDED_PORT]
};

/**
 * The data outputs an action hands a value on through, besides the rows a list
 * saves (`recordsPort`). Only the single-value read has one: `value`, what it
 * read, which Core fills from the port's `resultPath` in the dispatched answer
 * (`./extract/value-port.ts`, t646).
 */
const valuePortsByOutput: Partial<Record<WebAutomationActionType, readonly AutomationNodePort[]>> = {
  "web.dom.extract_hierarchy": [WEB_AUTOMATION_HIERARCHY_RECORDS_PORT],
  "web.dom.extract": [WEB_AUTOMATION_EXTRACT_VALUE_PORT]
};

/**
 * The post-conditions Core's transition comparison evaluates after the action.
 *
 * Core reads `node.parameterValues.expectedState` (`runtime/executor/
 * expected-transition.ts`) and hands it to the host boundary's
 * `expectationEvaluator` (`runtime/executor/transition-comparison.ts`), which
 * the domain binds over the `web.dom.assert` condition vocabulary. Declaring
 * the parameter here is what puts a value at that path for an authored or
 * generated web node: nothing else in this repository writes it, so without
 * this declaration the comparison has nothing to evaluate and Core falls back
 * to counting keys of an object that is never present.
 *
 * The shape is the assert request plus the element it is about:
 * `{ conditions: [{ kind, selector?, expected?, timeoutMs? }], mode?, timeoutMs? }`,
 * `kind` one of `exists`, `absent`, `text`, `url`, `visible`, `enabled`
 * (`actions/types.ts`, `WebAutomationAssertKind`), `mode` `all` or `any`.
 * It carries no default: an empty condition list would ask the host to prove
 * nothing and report a pass.
 */
/**
 * Core's node-definition metadata key for a verb whose success proves the page
 * is in a stated state (Core `AUTOMATION_STUDIO_NODE_VERIFIES_STATE_METADATA_KEY`,
 * `runtime/flow-change/contracts.ts`). Core's change verdict counts a later
 * node whose definition sets it to `true` as a downstream assertion, which is
 * how a web repair can be verified at all: web outputs declare no route and no
 * outputs, so without it a repaired step that merely succeeded is unverifiable.
 *
 * The literal stands in for Core's constant until Core's built output exports
 * it; then this line becomes an import of that name from
 * `fluxiq/automation`.
 */
const VERIFIES_STATE_METADATA_KEY = "verifiesState";

/**
 * Whether a verb reads the page or changes it, stated per verb so Core can ask
 * the node about repeat safety instead of inferring it from a failure's stage.
 *
 * Core's defensive policy admits a retry after a `verification`-staged failure
 * when the node says it only observes (`automationStudioNodeRepeatIsSafe`), and
 * withholds one for an ambiguous fault when the node says it mutates
 * (`automationStudioNodeMutates`). Without this every web verb was
 * indistinguishable to it: all nineteen dispatch through `builtin.policy.action`,
 * whose side-effect class is `external` unconditionally, so a rule keyed on that
 * class alone was a no-op for every node in this domain.
 *
 * It is the same vocabulary as Core's `AutomationStudioActionEffect`, so it
 * introduces no concept. It is a **total** record rather than two lists, so a
 * verb added later does not compile until somebody has decided whether repeating
 * it is safe -- which is the one question this answers and the one that must not
 * be answered by default.
 *
 * A read is `observe` even when it waits or scrolls: waiting again is harmless
 * and a delta scroll that runs twice moves the viewport, which no downstream step
 * depends on. Tab operations mutate: repeated open creates another tab and an
 * unnamed close can close the returned-to tab on replay. Everything that
 * presses, types, uploads, answers a dialog,
 * navigates or downloads mutates, and mutating is the answer whenever there is
 * doubt: this record is read to decide whether an action may be repeated, so the
 * cost of being wrong is one-sided.
 */
const WEB_AUTOMATION_ACTION_EFFECT: Readonly<Record<WebAutomationActionType, "observe" | "mutate">> = Object.freeze({
  "web.browser.navigate": "mutate",
  "web.browser.download": "mutate",
  "web.browser.tab": "mutate",
  "web.dom.click": "mutate",
  "web.dom.type": "mutate",
  "web.dom.clear": "mutate",
  "web.dom.select": "mutate",
  "web.dom.keypress": "mutate",
  "web.dom.check": "mutate",
  "web.dom.upload": "mutate",
  "web.dom.dialog": "mutate",
  "web.dom.scroll": "observe",
  "web.dom.hover": "observe",
  "web.dom.wait_for_selector": "observe",
  "web.dom.wait_for_text": "observe",
  "web.dom.extract": "observe",
  "web.dom.extract_hierarchy": "observe",
  "web.dom.extract_list": "observe",
  // Pressing Next twice moves two pages.
  "web.dom.next_page": "mutate",
  "web.dom.capture_snapshot": "observe",
  "web.dom.assert": "observe"
});

/**
 * The outputs that prove state rather than change it: each succeeds only when
 * the page shows what the node asked for. A click, a typed value or a
 * navigation succeeding says nothing about whether the page then looked right,
 * and a read (`extract`, `extract_list`, `capture_snapshot`) succeeds on
 * whatever it finds.
 */
const stateVerifyingOutputs: ReadonlySet<WebAutomationActionType> = new Set<WebAutomationActionType>([
  "web.dom.assert",
  "web.dom.wait_for_text",
  "web.dom.wait_for_selector"
]);

// What a model reads about `expectedState` (t432): what the step leaves the
// page showing, written as the script's `done when:` line, which names its
// element by handle and becomes `{ facts }` here (Core's
// `script-statements/step-done-when.ts`). The `conditions` form the evaluator
// also reads names its element by a locator, which a hand-authored Flow may
// write and a model never does, so it is not described to one.
const expectedStateParameter: AutomationNodeParameter = {
  id: "expectedState",
  label: "Expected State",
  description: "What the page shows once this step worked, checked after it runs. Write it as the step's `done when:` line, naming any element only by the handle the page view printed for it: `done when: text t9 contains \"Saved\"`.",
  valueType: "object",
  ui: { control: "value" }
};

/**
 * What a model reads about `target`: the one parameter it names an element
 * in, by handle (t432; user, 2026-10-10: the model names elements by the
 * handles the page view printed, and the rest "is all handled by extension").
 * Plan resolution turns the handle into the `selector` and `element` beside it
 * (`runtime/llm-evidence/plan-resolution/`), which a model never sees or writes
 * (`shownToModel: false`); Core writes `target` back as the adapted target when
 * the step runs.
 */
const TARGET_DESCRIPTION = "The element this step acts on, named only by the handle the page view printed for it, copied exactly: {\"handle\": \"t5\"}; in a Flow script, `target: t5`. A step that acts on an element needs one.";

export function webAutomationOutputNodeId(outputId: WebAutomationActionType): string {
  return `web.output.${outputId.replace(/^web\./, "").replace(/\./g, "-")}`;
}

/**
 * What a model reads about the scroll request: Core shows an object
 * parameter's description and example whole (`flow-bootstrap/plan/parameter-text.ts`).
 * Until t738 it read neither, and wrote keys the request does not have (social
 * `run-mvgf7ij5-a9747575`). The example must stay one
 * `webAutomationScrollRequestIssues` reads with no issue.
 */
const SCROLL_REQUEST_DESCRIPTION = "The scroll request, with only the keys mode, x, y and maxScrolls. "
  + "mode is by (scroll by x and y pixels), toElement (scroll the target into view) or untilStable (scroll down until the page stops growing). "
  + "untilStable requires maxScrolls, a whole number above zero: the most scrolls it makes. "
  + "Use untilStable to load every row of a list that grows in place as it scrolls before reading it.";

/**
 * What the model is told a select takes (t1081, bigbox `run-mwytbimp-e0c33977` steps 0014 and 0026): it wrote `label` beside the
 * target, then `option: {label}` with no `by`, because both parameters were shown bare. The example is a generic option, never a site's.
 */
const SELECT_VALUE_DESCRIPTION = "Names the option to choose: its value, or its visible words exactly as the page view prints them in [ | ] after the select's line. "
  + "Send this or option, never both; label and text are not parameters.";
const SELECT_OPTION_DESCRIPTION = "Names the option to choose, an object with by and the one key it names. "
  + "by is value (then value), label (then label, the visible words) or index (then index, a whole number from 0). "
  + "Without by the option is not read. Send this or value.";

export const webAutomationOutputNodeDefinitions: AutomationStudioNodeDefinition[] = webAutomationActionDefinitions.map((definition) =>
  createWebAutomationOutputNodeDefinition(definition)
);

export function createWebAutomationOutputNodeDefinition(definition: WebAutomationActionDefinition): AutomationStudioNodeDefinition {
  const requiredParameters = new Set(
    Array.isArray(definition.parameterSchema.required)
      ? definition.parameterSchema.required.filter((value): value is string => typeof value === "string")
      : []
  );
  const recordsPath = recordsPathByOutput[definition.actionType];
  const catalogText = catalogTextByOutput[definition.actionType];
  return {
    schemaVersion: "0.1",
    id: webAutomationOutputNodeId(definition.actionType),
    version: "1.0.0",
    label: definition.label,
    description: catalogText?.description ?? definition.description,
    category: "web",
    source: {
      kind: "importer",
      domainId: WEB_AUTOMATION_DOMAIN_ID,
      packageId: "@fluxiq-web-extension/domain",
      implementationKey: definition.actionType
    },
    availability: { kind: "domain", domainId: WEB_AUTOMATION_DOMAIN_ID },
    capabilities: { executable: true, stateAware: true, recordable: true },
    requiredRuntimeCapabilities: ["web.actions"],
    // **No node is privileged or approval-gated for being the kind of action it
    // is (t166).** These two flags were `!safeOutput` -- true for every output
    // that touches the page, which is every click, keypress, navigation, scroll,
    // selection and upload -- and Core reads them as permission rather than as
    // description. `runtime/llm/harness-options/registry.ts` drops an option
    // whose `requiresOperatorApproval` is true and whose tool id nobody
    // pre-approved, silently, so the model is not offered the tool at all; and
    // `runtime/flow-bootstrap/plan/risk.ts` marks any plan containing a
    // privileged node `high`, which is what keeps a repair from applying itself.
    // Neither asks what the action would actually cause. What it would cause is
    // declared per action and gated by Core's action permission gate, which is
    // untouched and is where a delete or a checkout is still stopped and put to
    // the person. `requiredPermissions` stays: that is who may operate this
    // domain at all, not whether this press is allowed.
    safety: {
      privileged: false,
      requiresOperatorApproval: false,
      requiredPermissions: ["web-automation.action"]
    },
    outputAction: { fixedOutputId: definition.actionType },
    actionEffect: WEB_AUTOMATION_NODE_ACTION_EFFECT[definition.actionType],
    // An element-target node may be run on a loop's current row; the others
    // (a navigation, a list extraction, a dialog answer) have no element to
    // scope, so they declare no port a loop could wire.
    inputs: requiredParameters.has("selector") ? [controlInput, itemInput] : [controlInput],
    outputs: [
      ...outputPorts,
      ...(branchPortsByOutput[definition.actionType] ?? []),
      ...(valuePortsByOutput[definition.actionType] ?? []).map((port) => ({ ...port })),
      ...(recordsPath ? [recordsPort] : [])
    ],
    // Every web parameter may be filled from state unless it says otherwise.
    // Only `recordOutput` does, for the reason Core gives its own: a binding
    // could replace the dataset schema, and with it the excluded fields.
    // A DOM step also says which child frame it ran in (`./frame-parameters.ts`, t1062); a tab-level one never does.
    parameters: [...parametersForOutput(definition.actionType), ...framesForOutput(definition.actionType), expectedStateParameter].map((parameter) => ({
      ...parameter,
      ...(requiredParameters.has(parameter.id) ? { required: true } : {}),
      allowStateBinding: parameter.allowStateBinding ?? true
    })),
    icon: iconForOutput(definition.actionType),
    tags: ["web-automation", "output", ...(operationTagsByOutput[definition.actionType] ?? []), ...(catalogText?.tags ?? [])],
    metadata: {
      domainId: WEB_AUTOMATION_DOMAIN_ID,
      outputId: definition.actionType,
      ...(definition.actionType === "web.dom.extract_hierarchy" ? { captureFormat: "web.hierarchy.v1", countKind: "root_occurrences" } : {}),
      parameterSchema: definition.parameterSchema,
      // Read or change: the question Core's defensive policy asks before it
      // repeats an action. See WEB_AUTOMATION_ACTION_EFFECT above.
      effect: WEB_AUTOMATION_ACTION_EFFECT[definition.actionType],
      // Which steps must declare their consequences, the domain's one rule (`../actions/consequence-declaration.ts`): Core
      // schedules a saved step to run as saved in a repair's test only where its declaration is not required or present (t439).
      consequenceDeclaration: WEB_AUTOMATION_ACTION_CONSEQUENCE_DECLARATION[definition.actionType],
      // Core's element-target preparation (`runtime/io-policy.ts`) resolves the
      // recorded fingerprint against the runtime candidates, and applies its
      // confidence floor, only for an output that declares this. The flag is
      // derived from the action's own schema row rather than listed by hand, so
      // it cannot drift from it: an action that requires a selector cannot run
      // without an element, and an action that does not — a delta scroll, a
      // key press to the focused element, a URL assertion, a tab operation —
      // must not declare it, because Core fails an action outright when a
      // declared element target has no fingerprint to resolve.
      ...(requiredParameters.has("selector") ? { elementTarget: true } : {}),
      ...(recordsPath ? { recordsPath } : {}),
      // Its rows go on in page order, and where its author writes its process keys (`./extract-list/rows-order.ts`, t751).
      ...(definition.actionType === "web.dom.extract_list" ? structuredClone(WEB_AUTOMATION_EXTRACT_LIST_ROWS_ORDER) : {}),
      ...(stateVerifyingOutputs.has(definition.actionType) ? { [VERIFIES_STATE_METADATA_KEY]: true } : {})
    }
  };
}

function parametersForOutput(outputId: WebAutomationActionType): AutomationNodeParameter[] {
  const selectorParameters: AutomationNodeParameter[] = [
    { id: "target", label: "Adapted Target", description: TARGET_DESCRIPTION, valueType: "object", example: { handle: "t5" }, ui: { control: "value" } },
    // Filled from the handle in `target`, never by a model (`TARGET_DESCRIPTION`).
    { id: "selector", label: "Selector", valueType: "string", shownToModel: false, targetRefresh: true, ui: { control: "text", placeholder: "CSS selector" } },
    { id: "element", label: "Element", valueType: "object", shownToModel: false, targetRefresh: true, ui: { control: "value" } },
    { id: "visualTarget", label: "Visual Target", valueType: "object", shownToModel: false, ui: { control: "value" } },
    { id: "timeoutMs", label: "Timeout", valueType: "number", defaultValue: 10_000, timing: true }
  ];
  // A structured parameter is an `object` whose shape is the matching field of
  // `WebAutomationActionCommand`, declared in `actions/schemas.ts`. The flat
  // scalars beside it stay authorable, and a recorded action fills them.
  const structured = (id: string, label: string): AutomationNodeParameter => ({ id, label, valueType: "object", ui: { control: "value" } });
  // The options a saved act requires chosen before it runs (t1030): written by Core from the build's evidence, never by a model,
  // and checked by the page's typed state before the act (`../actions/requires-chosen/`).
  const requiresChosen: AutomationNodeParameter = { id: "requiresChosen", label: "Options Chosen First", valueType: "array", shownToModel: false, ui: { control: "value" } };
  if (outputId === "web.browser.navigate") return [
    { id: "url", label: "URL", valueType: "string", required: true, ui: { control: "text", placeholder: "https://example.com" } },
    WEB_AUTOMATION_NEW_TAB_PARAMETER
  ];
  if (outputId === "web.dom.type") return [...selectorParameters, { id: "text", label: "Text", valueType: "string", defaultValue: "", ui: { control: "textarea" } }, WEB_AUTOMATION_SUBMIT_PARAMETER, requiresChosen];
  if (outputId === "web.dom.select") return [
    ...selectorParameters,
    { id: "value", label: "Value", valueType: "string", defaultValue: "", description: SELECT_VALUE_DESCRIPTION, example: "the option's visible words", ui: { control: "text" } },
    { ...structured("option", "Option"), description: SELECT_OPTION_DESCRIPTION, example: { by: "label", label: "the option's visible words" } }
  ];
  if (outputId === "web.dom.keypress") return [...selectorParameters, { id: "key", label: "Key", valueType: "string", defaultValue: "", ui: { control: "text" } }, structured("modifiers", "Modifiers"), requiresChosen];
  if (outputId === "web.dom.scroll") return [
    ...selectorParameters,
    { id: "x", label: "X", valueType: "number", defaultValue: 0 },
    { id: "y", label: "Y", valueType: "number", defaultValue: 0 },
    { id: "smooth", label: "Smooth", valueType: "boolean", defaultValue: false },
    { ...structured("scroll", "Scroll Mode"), description: SCROLL_REQUEST_DESCRIPTION, example: { mode: "untilStable", maxScrolls: 20 } }
  ];
  // The model chooses the instructed end state from observations; Core grounds the exact copy.
  if (outputId === "web.dom.click") return [...selectorParameters, { ...structured("ensureState", "Ensure State"), description: "Choose the state the instruction asks to leave. Copy an exact observed state signature from this control's shown state or observed before/after press states; a control already showing it is skipped." }, requiresChosen];
  if (outputId === "web.dom.extract") return [...selectorParameters, webAutomationExtractReadParameter()];
  if (outputId === "web.dom.wait_for_selector") return [...selectorParameters, structured("wait", "Condition")];
  if (outputId === "web.dom.wait_for_text") return [
    { id: "text", label: "Text", valueType: "string", required: true, ui: { control: "text" } },
    { id: "timeoutMs", label: "Timeout", valueType: "number", defaultValue: 10_000, timing: true },
    structured("wait", "Condition")
  ];
  if (outputId === "web.dom.capture_snapshot") return [];
  if (outputId === "web.dom.check") return [...selectorParameters, { id: "checked", label: "Checked", valueType: "boolean", defaultValue: true }];
  if (outputId === "web.dom.assert") return [...selectorParameters, structured("assert", "Assertion")];
  if (outputId === "web.dom.extract_list") return webAutomationExtractListParameters();
  if (outputId === "web.dom.next_page") return webAutomationNextPageParameters();
  if (outputId === "web.dom.upload") return [...selectorParameters, structured("upload", "Files")];
  if (outputId === "web.dom.dialog") return [structured("dialog", "Dialog")];
  if (outputId === "web.browser.tab") return [structured("tab", "Tab")];
  if (outputId === "web.browser.download") return [structured("download", "Download")];
  return selectorParameters;
}

/** The frame parameters a DOM step's node declares: every `web.dom.*` output acts inside one document, a navigation, tab or download on the tab. */
function framesForOutput(outputId: WebAutomationActionType): readonly AutomationNodeParameter[] {
  return outputId.startsWith("web.dom.") ? WEB_AUTOMATION_FRAME_PARAMETERS.map((parameter) => ({ ...parameter })) : [];
}

function iconForOutput(outputId: WebAutomationActionType): string {
  if (outputId === "web.browser.navigate") return "navigation";
  if (outputId === "web.dom.click") return "mouse-pointer-click";
  if (outputId === "web.dom.hover") return "mouse-pointer";
  if (outputId === "web.dom.type") return "text-cursor-input";
  if (outputId === "web.dom.extract") return "scan-search";
  if (outputId === "web.dom.capture_snapshot") return "camera";
  if (outputId === "web.dom.check") return "square-check";
  if (outputId === "web.dom.assert") return "circle-check";
  if (outputId === "web.dom.extract_list") return "table";
  if (outputId === "web.dom.next_page") return "chevrons-right";
  if (outputId === "web.dom.upload") return "upload";
  if (outputId === "web.dom.dialog") return "message-square";
  if (outputId === "web.browser.tab") return "app-window";
  if (outputId === "web.browser.download") return "download";
  return "square-dot";
}
