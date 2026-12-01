// T1 coverage of the recording mapping table in
// docs/working/mvp-week1-web-automation-reliability-plan/reports/audit-recording.md
// ("Mapping table: recording event -> input -> output -> executable"): one
// case per row, each asserting the domain event type, the live input, the
// registered output, the output node, and the output parameters.

import assert from "node:assert/strict";
import { WEB_AUTOMATION_ACTION_TYPES } from "../../actions/types";
import { WEB_AUTOMATION_EVENTS } from "../../constants";
import { webAutomationRecordedExtraction } from "../../actions/extraction";
import { listWebAutomationOutputNodeDefinitions, webAutomationOutputNodeId, webAutomationOutputPayload } from "../../output-nodes";
import {
  WEB_AUTOMATION_INPUT_IDS,
  actionInputDefinitions,
  stateInputDefinitions,
  webAutomationEventTypeForClientKind,
  webAutomationInputIdForRecordedEvent,
  webAutomationRecordedAction,
  type WebAutomationRecordedInputPayload
} from "../input-model";

const button = { selector: "#save", tagName: "button", text: "Save", xpath: "/html/body/form/button", id: "save", role: "button" };
const field = { selector: "input[name=q]", tagName: "input", inputType: "text", name: "q", xpath: "/html/body/form/input" };
const planSelect = { selector: "select#plan", tagName: "select", id: "plan" };
const termsCheckbox = { selector: "input#terms", tagName: "input", inputType: "checkbox", id: "terms" };
const termsCheckboxChecked = { ...termsCheckbox, checked: true };
const planRadio = { selector: "input#plan-team", tagName: "input", inputType: "radio", id: "plan-team" };
const visualTarget = { namespace: "web", statePath: "web.elements.button.save", selector: "#save" };

function recorded(kind: string, extra: Partial<WebAutomationRecordedInputPayload> = {}): WebAutomationRecordedInputPayload {
  return { kind, url: "https://example.test/form", title: "Form", sequence: 1, ...extra };
}

type Row = {
  row: string;
  event: WebAutomationRecordedInputPayload;
  eventType: string;
  inputId?: string;
  outputId?: typeof WEB_AUTOMATION_ACTION_TYPES[number];
};

const rows: Row[] = [
  { row: "1 content.ready", event: recorded("content.ready"), eventType: WEB_AUTOMATION_EVENTS.clientReady },
  { row: "2 browser.tab", event: recorded("browser.tab"), eventType: WEB_AUTOMATION_EVENTS.tabStateChanged },
  {
    row: "3 browser.navigation, typed",
    event: recorded("browser.navigation", { metadata: { transition: "typed" } }),
    eventType: WEB_AUTOMATION_EVENTS.pageNavigated,
    inputId: WEB_AUTOMATION_INPUT_IDS.navigationRequested,
    outputId: "web.browser.navigate"
  },
  { row: "4 browser.navigation, not typed", event: recorded("browser.navigation", { metadata: { transition: "link" } }), eventType: WEB_AUTOMATION_EVENTS.pageNavigated },
  { row: "4a browser.navigation, explained: a click's landing is evidence", event: recorded("browser.navigation", { metadata: { transition: "explained", explainedBy: 1, explainedByEventId: "web.1.100" } }), eventType: WEB_AUTOMATION_EVENTS.pageNavigated },
  {
    row: "5 dom.click",
    event: recorded("dom.click", { element: button }),
    eventType: WEB_AUTOMATION_EVENTS.elementClicked,
    inputId: WEB_AUTOMATION_INPUT_IDS.elementClicked,
    outputId: "web.dom.click"
  },
  {
    row: "6 dom.input, non-empty",
    event: recorded("dom.input", { element: field, inputValue: "ada" }),
    eventType: WEB_AUTOMATION_EVENTS.elementInputChanged,
    inputId: WEB_AUTOMATION_INPUT_IDS.textEntered,
    outputId: "web.dom.type"
  },
  {
    row: "7 dom.input, empty value",
    event: recorded("dom.input", { element: field, inputValue: "" }),
    eventType: WEB_AUTOMATION_EVENTS.elementInputChanged,
    inputId: WEB_AUTOMATION_INPUT_IDS.fieldCleared,
    outputId: "web.dom.clear"
  },
  {
    row: "8 dom.change, <select>",
    event: recorded("dom.change", { element: planSelect, inputValue: "team" }),
    eventType: WEB_AUTOMATION_EVENTS.elementChanged,
    inputId: WEB_AUTOMATION_INPUT_IDS.optionSelected,
    outputId: "web.dom.select"
  },
  {
    // A checkbox is set, not typed into. Without a recorded checked state the
    // replay would have to guess between checking and unchecking, so the
    // toggle stays evidence rather than becoming a wrong action.
    row: "9 dom.change, checkbox, no recorded state",
    event: recorded("dom.change", { element: termsCheckbox, inputValue: "on" }),
    eventType: WEB_AUTOMATION_EVENTS.elementChanged
  },
  {
    row: "9a dom.change, checkbox with a recorded state",
    event: recorded("dom.change", { element: termsCheckboxChecked, inputValue: "on" }),
    eventType: WEB_AUTOMATION_EVENTS.elementChanged,
    inputId: WEB_AUTOMATION_INPUT_IDS.checkboxToggled,
    outputId: "web.dom.check"
  },
  {
    // A radio's change can only mean "now selected", so it needs no recorded state.
    row: "9b dom.change, radio",
    event: recorded("dom.change", { element: planRadio, inputValue: "team" }),
    eventType: WEB_AUTOMATION_EVENTS.elementChanged,
    inputId: WEB_AUTOMATION_INPUT_IDS.checkboxToggled,
    outputId: "web.dom.check"
  },
  { row: "10 dom.submit", event: recorded("dom.submit", { element: { selector: "form", tagName: "form" } }), eventType: WEB_AUTOMATION_EVENTS.formSubmitted },
  {
    row: "11 dom.keydown",
    event: recorded("dom.keydown", { element: field, key: "Enter" }),
    eventType: WEB_AUTOMATION_EVENTS.keyboardPressed,
    inputId: WEB_AUTOMATION_INPUT_IDS.keyPressed,
    outputId: "web.dom.keypress"
  },
  {
    row: "12 dom.scroll",
    event: recorded("dom.scroll", { scroll: { x: 0, y: 640 }, metadata: { sourceEvent: "wheel", deltaY: 120 } }),
    eventType: WEB_AUTOMATION_EVENTS.scrollChanged,
    inputId: WEB_AUTOMATION_INPUT_IDS.pageScrolled,
    outputId: "web.dom.scroll"
  },
  { row: "13 dom.wheel, never emitted", event: recorded("dom.wheel", { scroll: { x: 0, y: 640 } }), eventType: WEB_AUTOMATION_EVENTS.mouseWheel },
  { row: "14 dom.mutation", event: recorded("dom.mutation"), eventType: WEB_AUTOMATION_EVENTS.domMutated },
  { row: "15 dom.focus, never emitted", event: recorded("dom.focus", { element: field }), eventType: WEB_AUTOMATION_EVENTS.elementFocused },
  { row: "16 dom.blur, never emitted", event: recorded("dom.blur", { element: field }), eventType: WEB_AUTOMATION_EVENTS.elementBlurred },
  { row: "17 dom.snapshot, never emitted", event: recorded("dom.snapshot"), eventType: WEB_AUTOMATION_EVENTS.snapshotCaptured },
  { row: "18 action.result", event: recorded("action.result"), eventType: WEB_AUTOMATION_EVENTS.actionExecuted },
  { row: "19 client.error, never emitted", event: recorded("client.error"), eventType: WEB_AUTOMATION_EVENTS.clientError }
];

// The rows the twenty-eighth dispatch added: a tab switch or close (P4) and a
// file choice (P5). Row 2 above, a `browser.tab` with no `tab`, stays evidence.
const fileInput = { selector: "#attachment", tagName: "input", inputType: "file", id: "attachment" };
rows.push(
  {
    row: "2a browser.tab, a switch with a path",
    event: recorded("browser.tab", { tab: { operation: "switch", urlPath: "/scenarios/multi-tab/details" } }),
    eventType: WEB_AUTOMATION_EVENTS.tabStateChanged,
    inputId: WEB_AUTOMATION_INPUT_IDS.tabSwitched,
    outputId: "web.browser.tab"
  },
  {
    row: "2b browser.tab, a close",
    event: recorded("browser.tab", { tab: { operation: "close" } }),
    eventType: WEB_AUTOMATION_EVENTS.tabStateChanged,
    inputId: WEB_AUTOMATION_INPUT_IDS.tabClosed,
    outputId: "web.browser.tab"
  },
  // A switch naming no tab would go to whichever tab happened to be in front.
  { row: "2c browser.tab, a switch without a path", event: recorded("browser.tab", { tab: { operation: "switch" } }), eventType: WEB_AUTOMATION_EVENTS.tabStateChanged },
  { row: "2d browser.tab, a switch whose path is a full URL", event: recorded("browser.tab", { tab: { operation: "switch", urlPath: "https://example.test/details?session=tok" } }), eventType: WEB_AUTOMATION_EVENTS.tabStateChanged },
  { row: "2e browser.tab, the recording-start marker", event: recorded("browser.tab", { metadata: { recordingState: "started" } }), eventType: WEB_AUTOMATION_EVENTS.tabStateChanged },
  {
    row: "9c dom.change, file input",
    event: recorded("dom.change", { element: fileInput, inputValue: "C:\\fakepath\\tax-return-2025.pdf" }),
    eventType: WEB_AUTOMATION_EVENTS.elementChanged,
    inputId: WEB_AUTOMATION_INPUT_IDS.filesChosen,
    outputId: "web.dom.upload"
  },
  {
    // What the recorder sends once it stops reading a file input's value.
    row: "9d dom.change, file input with no recorded value",
    event: recorded("dom.change", { element: fileInput }),
    eventType: WEB_AUTOMATION_EVENTS.elementChanged,
    inputId: WEB_AUTOMATION_INPUT_IDS.filesChosen,
    outputId: "web.dom.upload"
  },
  // An input the user emptied holds no files: no upload, and never a cleared field.
  { row: "9e dom.change, file input emptied", event: recorded("dom.change", { element: fileInput, inputValue: "" }), eventType: WEB_AUTOMATION_EVENTS.elementChanged },
  { row: "9f dom.input, file input", event: recorded("dom.input", { element: fileInput, inputValue: "C:\\fakepath\\tax-return-2025.pdf" }), eventType: WEB_AUTOMATION_EVENTS.elementInputChanged, inputId: WEB_AUTOMATION_INPUT_IDS.filesChosen, outputId: "web.dom.upload" },
  // What the recorder sends since it withholds a file input's value: presence only.
  { row: "9g dom.change, file input recorded holding files", event: recorded("dom.change", { element: { ...fileInput, hasValue: true } }), eventType: WEB_AUTOMATION_EVENTS.elementChanged, inputId: WEB_AUTOMATION_INPUT_IDS.filesChosen, outputId: "web.dom.upload" },
  // A cancelled choice recorded the same way holds no files. As an upload, the runner would fill it.
  { row: "9h dom.change, file input recorded holding no files", event: recorded("dom.change", { element: { ...fileInput, hasValue: false } }), eventType: WEB_AUTOMATION_EVENTS.elementChanged },
  { row: "9i dom.input, file input recorded holding no files", event: recorded("dom.input", { element: { ...fileInput, hasValue: false } }), eventType: WEB_AUTOMATION_EVENTS.elementInputChanged }
);

// The rows X4 added: an extraction the user defined with the picker. A list is
// the one form with a registered input; a single value has none, because
// nothing can produce one (`io/input-model.ts`), so it stays evidence.
const listExtraction = {
  form: "list",
  datasetId: "products:4f1c9a",
  label: "Products",
  itemCount: 24,
  request: { item: "li.product", fields: { name: { kind: "text", selector: ".name" } }, paginate: { next: "a.next", maxPages: 3 } },
  fieldLabels: { name: "Product name" }
};
const valueExtraction = { form: "value", label: "Order total", read: { mode: "text" } };
const heading = { selector: "h1.total", tagName: "h1", id: "total" };
rows.push(
  {
    row: "20 data.extract, a list",
    event: recorded("data.extract", { extraction: listExtraction }),
    eventType: WEB_AUTOMATION_EVENTS.dataExtractionDefined,
    inputId: WEB_AUTOMATION_INPUT_IDS.dataExtractionDefined,
    outputId: "web.dom.extract_list"
  },
  // A single value maps to no input. The picker refuses to start a `value` pick
  // and refuses one that arrives anyway, and the confirm path refuses a `value`
  // definition, so an input for it would be a trigger that never fires.
  {
    row: "20a data.extract, a single value",
    event: recorded("data.extract", { element: heading, extraction: valueExtraction }),
    eventType: WEB_AUTOMATION_EVENTS.dataExtractionDefined
  },
  // A request the lift would refuse at dispatch must not become a node here
  // either: the node would reach Core, dispatch, and be refused with the Flow
  // already built around it.
  { row: "20b data.extract, a request that cannot be read", event: recorded("data.extract", { extraction: { ...listExtraction, request: { item: "li.product", fields: {} } } }), eventType: WEB_AUTOMATION_EVENTS.dataExtractionDefined },
  { row: "20c data.extract, a field key Core would refuse", event: recorded("data.extract", { extraction: { ...listExtraction, request: { item: "li.product", fields: { "Product name": { kind: "text" } } } } }), eventType: WEB_AUTOMATION_EVENTS.dataExtractionDefined },
  { row: "20d data.extract, no definition at all", event: recorded("data.extract"), eventType: WEB_AUTOMATION_EVENTS.dataExtractionDefined },
  // A value read needs a target: the verb reads one element.
  { row: "20e data.extract, a single value with no element", event: recorded("data.extract", { extraction: valueExtraction }), eventType: WEB_AUTOMATION_EVENTS.dataExtractionDefined }
);

const outputNodes = listWebAutomationOutputNodeDefinitions();

for (const { row, event, eventType, inputId, outputId } of rows) {
  assert.equal(webAutomationEventTypeForClientKind(event.kind), eventType, `row ${row}: domain event type`);
  assert.equal(webAutomationInputIdForRecordedEvent(event), inputId, `row ${row}: live input`);
  const action = webAutomationRecordedAction(eventType, event, event.metadata);
  assert.equal(action?.inputId, inputId, `row ${row}: mapped input`);
  assert.equal(action?.outputId, outputId, `row ${row}: registered output`);
  if (inputId === undefined || outputId === undefined) continue;
  assert.equal(actionInputDefinitions.find(([id]) => id === inputId)?.[2], outputId, `row ${row}: input definition names the output`);
  const node = outputNodes.find((definition) => definition.outputAction?.fixedOutputId === outputId);
  assert.equal(node?.id, webAutomationOutputNodeId(outputId), `row ${row}: output node`);
  assert.deepEqual(action?.parameters, webAutomationOutputPayload(outputId, event), `row ${row}: parameters equal the live output binding payload`);
}

// Row 12 is the fix: the scroll input is keyed on `dom.scroll`, which the recorder emits.
assert.equal(webAutomationOutputNodeId("web.dom.scroll"), "web.output.dom-scroll");
assert.deepEqual(webAutomationRecordedAction(WEB_AUTOMATION_EVENTS.scrollChanged, { scroll: { x: 0, y: 640 } })?.parameters, { x: 0, y: 640 });
assert.equal(webAutomationRecordedAction(WEB_AUTOMATION_EVENTS.mouseWheel, { scroll: { x: 0, y: 640 } }), undefined);

// Parameters keep the full element fingerprint and visual target, so replay can fall back when the selector drifts.
const click = webAutomationRecordedAction(WEB_AUTOMATION_EVENTS.elementClicked, { element: button, visualTarget });
assert.equal(click?.parameters.selector, "#save");
assert.deepEqual(click?.parameters.element, { selector: "#save", xpath: "/html/body/form/button", id: "save", tagName: "button", text: "Save", role: "button" });
assert.deepEqual(click?.parameters.visualTarget, visualTarget);
assert.equal(webAutomationRecordedAction(WEB_AUTOMATION_EVENTS.elementInputChanged, { element: field, inputValue: "ada" })?.parameters.text, "ada");
assert.equal(webAutomationRecordedAction(WEB_AUTOMATION_EVENTS.elementChanged, { element: planSelect, inputValue: "team" })?.parameters.value, "team");
assert.equal(webAutomationRecordedAction(WEB_AUTOMATION_EVENTS.keyboardPressed, { element: field, key: "Enter" })?.parameters.key, "Enter");
assert.deepEqual(webAutomationRecordedAction(WEB_AUTOMATION_EVENTS.pageNavigated, { url: "https://example.test/next" }, { transition: "typed" })?.parameters, { url: "https://example.test/next" });

// Navigation: only a typed navigation that is not the recording's starting point is a user action.
assert.equal(webAutomationInputIdForRecordedEvent(recorded("browser.navigation")), undefined);
assert.equal(webAutomationInputIdForRecordedEvent(recorded("browser.navigation", { metadata: { reason: "recording_start" } })), undefined);
assert.equal(webAutomationInputIdForRecordedEvent(recorded("browser.navigation", { metadata: { reason: "recording_start", transition: "typed" } })), undefined);

// An event is executable only when its output's required parameters are present.
assert.equal(webAutomationInputIdForRecordedEvent(recorded("browser.navigation", { url: "", metadata: { transition: "typed" } })), undefined, "navigation needs a URL");
assert.equal(webAutomationInputIdForRecordedEvent(recorded("dom.click")), undefined, "click needs a target selector");
assert.equal(webAutomationInputIdForRecordedEvent(recorded("dom.input", { inputValue: "ada" })), undefined, "text entry needs a target selector");
assert.equal(webAutomationInputIdForRecordedEvent(recorded("dom.change", { element: { tagName: "select" }, inputValue: "team" })), undefined, "select needs a target selector");
assert.equal(webAutomationInputIdForRecordedEvent(recorded("dom.keydown", { element: field })), undefined, "key press needs a key");
assert.equal(webAutomationInputIdForRecordedEvent(recorded("dom.keydown", { key: "Escape" })), WEB_AUTOMATION_INPUT_IDS.keyPressed, "a key press may target the focused element");
assert.equal(webAutomationInputIdForRecordedEvent(recorded("dom.scroll")), undefined, "scroll needs a coordinate");
assert.equal(webAutomationInputIdForRecordedEvent(recorded("dom.scroll", { scroll: { y: 0 } })), WEB_AUTOMATION_INPUT_IDS.pageScrolled, "scrolling back to the top is a coordinate");

// Outputs with no recording input: dispatch-only, never produced from a user action.
const inputOutputs: string[] = actionInputDefinitions.map(([, , outputId]) => outputId);
const recordableOutputs: string[] = [...new Set(inputOutputs)];
const dispatchOnlyOutputs = [
  "web.dom.wait_for_selector", "web.dom.wait_for_text", "web.dom.capture_snapshot",
  // Added in Week 1 (decision D6). `web.dom.check` is recordable, from a
  // checkbox or radio change; `web.dom.upload` from a file choice; and
  // `web.browser.tab` from a tab switch or close. The rest are authored or
  // driven by a Flow and no recorded user event produces one.
  //
  // X4 made `web.dom.extract_list` recordable: the picker records a list
  // definition. `web.dom.extract` stayed dispatch-only -- the picker cannot
  // define a single value, so no recorded event produces one, and no input is
  // registered for it.
  "web.dom.assert", "web.dom.dialog", "web.browser.download", "web.dom.extract",
  // A Flow's next-page step (contract C1) is built from a detected list, never recorded.
  "web.dom.next_page",
  // A hover (t903) is authored where a page reveals a control only under the
  // pointer; the recorder treats pointer movement as passive evidence
  // (`recording/recorded-step-reader.ts`), so no recorded event produces one.
  "web.dom.hover",
  // An element's whole hierarchy as data (t1106, `27c500aa6`; user, 2026-11-28): authored on a node, never recorded.
  "web.dom.extract_hierarchy"
];
// Every action input names one output. Only the tab switch and the tab close
// share theirs: both are `web.browser.tab`, told apart by the operation the node carries.
assert.deepEqual(inputOutputs.filter((outputId, index) => inputOutputs.indexOf(outputId) !== index), ["web.browser.tab"], "only the tab operations share an output");
assert.deepEqual([...recordableOutputs, ...dispatchOnlyOutputs].sort(), [...WEB_AUTOMATION_ACTION_TYPES].sort(), "every output is recordable or dispatch-only");

// The recording-start marker stays non-executable however it arrives: stored,
// its `recordingState` is on the payload, and it never carries a `tab`.
assert.equal(webAutomationRecordedAction(WEB_AUTOMATION_EVENTS.tabStateChanged, { url: "https://example.test/start", title: "Start", sequence: 1, recordingState: "started" }), undefined);
assert.equal(webAutomationRecordedAction(WEB_AUTOMATION_EVENTS.tabStateChanged, { url: "https://example.test/start", recordingState: "started" }, { recordingState: "started", clientKind: "browser.tab" }), undefined);
// A recorded tab node names its tab by path and carries no tab id, origin or query.
assert.deepEqual(webAutomationRecordedAction(WEB_AUTOMATION_EVENTS.tabStateChanged, { url: "http://127.0.0.1:4173/details?session=tok", tab: { operation: "switch", urlPath: "/details" } })?.parameters, { tab: { operation: "switch", urlPath: "/details" } });
// A file choice's node asks for the files, and holds no file name.
const chosen = webAutomationRecordedAction(WEB_AUTOMATION_EVENTS.elementChanged, { element: { ...fileInput, value: "C:\\fakepath\\tax-return-2025.pdf" }, inputValue: "C:\\fakepath\\tax-return-2025.pdf" });
assert.deepEqual(chosen?.parameters.upload, { $state: { path: "web.upload.attachment" } });
assert.equal(JSON.stringify(chosen?.parameters).includes("tax-return"), false, "the recorded file name is nowhere in the node");
for (const outputId of dispatchOnlyOutputs) {
  assert.equal(recordableOutputs.includes(outputId), false, `${outputId} is dispatch-only`);
}

// A control whose value the recorder withheld asks for it at run time instead of
// carrying it (`output-nodes/secret-binding.ts`). That request satisfies the
// required `text`: refusing it dropped the step from the Flow without a word.
const passwordField = { selector: "#password", tagName: "input", inputType: "password", testId: "password", attributes: { type: "password", "data-testid": "password" } };
const withheld = webAutomationRecordedAction(WEB_AUTOMATION_EVENTS.elementInputChanged, { element: passwordField });
assert.equal(withheld?.inputId, WEB_AUTOMATION_INPUT_IDS.textEntered, "a withheld value is still a text entry, not evidence");
assert.equal(withheld?.outputId, "web.dom.type");
assert.deepEqual(withheld?.parameters.text, { $state: { path: "web.secret.password" } }, "the node carries the request, and no value");
assert.equal(webAutomationInputIdForRecordedEvent(recorded("dom.input", { element: passwordField })), WEB_AUTOMATION_INPUT_IDS.textEntered, "the live gateway path agrees with the mapper");
// Only a request counts: an ordinary control with no recorded value has nothing to type.
assert.equal(webAutomationRecordedAction(WEB_AUTOMATION_EVENTS.elementInputChanged, { element: field }), undefined, "an empty literal is still not executable");

// A recorded extraction's node carries the request the picker recorded, and the
// definition it was rebuilt from holds no value read from the page (D3).
const recordedList = webAutomationRecordedAction(WEB_AUTOMATION_EVENTS.dataExtractionDefined, recorded("data.extract", { extraction: { ...listExtraction, samples: [{ name: "SENTINEL-PAGE-VALUE" }] } }));
assert.equal(recordedList?.outputId, "web.dom.extract_list");
assert.deepEqual(recordedList?.parameters.extractList, listExtraction.request, "the node carries the request it was recorded with");
assert.equal(JSON.stringify(recordedList?.parameters).includes("SENTINEL-PAGE-VALUE"), false, "no sample value reaches the node");
// A single-value definition is read by the domain and maps to nothing: no input
// is registered for it, so it never becomes an executable read.
assert.deepEqual(webAutomationRecordedExtraction({ ...valueExtraction }), { form: "value", label: "Order total", read: { mode: "text" } }, "the domain still reads a value definition");
assert.equal(webAutomationRecordedAction(WEB_AUTOMATION_EVENTS.dataExtractionDefined, recorded("data.extract", { element: heading, extraction: valueExtraction })), undefined, "and it resolves to no input");
assert.equal(Object.values(WEB_AUTOMATION_INPUT_IDS as Record<string, string>).includes("web.user.value_extraction_defined"), false, "the input it had is not registered");

// State and evidence inputs never become executable.
assert.equal(stateInputDefinitions.every((input) => (input.role as string) !== "action"), true);
const stateInputIds: string[] = stateInputDefinitions.map((input) => input.id);
for (const { event, eventType } of rows) {
  const inputId = webAutomationRecordedAction(eventType, event, event.metadata)?.inputId;
  assert.equal(inputId !== undefined && stateInputIds.includes(inputId), false);
}

console.log("Web automation input model tests passed.");
