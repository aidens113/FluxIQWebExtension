import type { JsonObject } from "fluxiq/core";
import { WEB_AUTOMATION_EXTRACT_READ_MODES, webAutomationExtractListSchema } from "./extraction";
import { webAutomationNextPageSchema } from "./next-page";
import type { WebAutomationActionType } from "./types";

export type WebAutomationActionDefinition = {
  actionType: WebAutomationActionType;
  label: string;
  description: string;
  parameterSchema: JsonObject;
};

// The identity signals are Core's element-fingerprint signals by name
// (`fingerprinting/element-fingerprint.ts`): `testId`, `accessibleName` and
// `label` are three of its highest-weighted, so a target that carries them
// scores against a candidate instead of falling back to the selector.
const elementFingerprintSchema = {
  type: "object",
  label: "Element fingerprint",
  properties: {
    selector: { type: "string", label: "CSS selector" }, xpath: { type: "string", label: "XPath" },
    id: { type: "string", label: "ID" }, classNames: { type: "array", label: "Class names" },
    visibleText: { type: "string", label: "Visible text" }, tagName: { type: "string", label: "Tag name" },
    role: { type: "string", label: "ARIA role" }, name: { type: "string", label: "Accessible name" },
    href: { type: "string", label: "Link URL" }, attributes: { type: "object", label: "Attributes" },
    testId: { type: "string", label: "Test id" }, accessibleName: { type: "string", label: "Accessible name" },
    label: { type: "string", label: "Label" }
  }
} satisfies JsonObject;

const visualTargetSchema = {
  type: "object",
  label: "Visual target",
  properties: {
    namespace: { type: "string", label: "State namespace" },
    statePath: { type: "string", label: "State path" },
    selector: { type: "string", label: "CSS selector" },
    frameId: { type: "string", label: "Visual frame" },
    layerId: { type: "string", label: "Visual layer" },
    documentLayerId: { type: "string", label: "Document visual layer" },
    bounds: { type: "object", label: "Viewport bounds" },
    documentBounds: { type: "object", label: "Document bounds" },
    anchor: { type: "object", label: "Anchor" },
    confidence: { type: "number", label: "Confidence" },
    metadata: { type: "object", label: "Metadata" }
  }
} satisfies JsonObject;

const elementProperties = { selector: { type: "string", label: "CSS selector" }, element: elementFingerprintSchema, visualTarget: visualTargetSchema };

const selectorSchema = {
  type: "object",
  required: ["selector"],
  properties: {
    ...elementProperties,
    timeoutMs: { type: "integer", label: "Timeout in ms" }
  }
} satisfies JsonObject;

// The structured parameters below are named and shaped exactly as the fields
// of `WebAutomationActionCommand` (`actions/types.ts`). A Flow's parameters
// reach the extension unaltered, so one shape crosses the wire rather than a
// domain shape that some mapper has to reshape into the command's.

/** `WebAutomationWaitRequest`. */
const waitSchema = {
  type: "object",
  label: "Wait condition",
  properties: {
    condition: { type: "string", label: "Condition", enum: ["present", "visible", "enabled", "absent", "url", "stable"] },
    url: { type: "string", label: "URL" },
    stableForMs: { type: "integer", label: "Stable for, in ms" }
  }
} satisfies JsonObject;

/** `WebAutomationRequiredChoice[]` (t1030): the options a saved act requires chosen first, each where it is found again and its words. */
const requiresChosenSchema = {
  type: "array",
  label: "Options chosen first",
  items: { type: "object", required: ["at", "words"], properties: { at: { type: "object", required: ["selector"], properties: { selector: { type: "string" }, element: elementFingerprintSchema } }, words: { type: "string" } } }
} satisfies JsonObject;

/** `WebAutomationKeyModifiers`. */
const keyModifiersSchema = {
  type: "object",
  label: "Modifier keys",
  properties: {
    alt: { type: "boolean", label: "Alt" }, ctrl: { type: "boolean", label: "Control" },
    meta: { type: "boolean", label: "Meta" }, shift: { type: "boolean", label: "Shift" }
  }
} satisfies JsonObject;

/** `WebAutomationOptionSelector`. `by` decides which of the other three names the option. */
const optionSelectorSchema = {
  type: "object",
  label: "Option",
  required: ["by"],
  properties: {
    by: { type: "string", label: "Match by", enum: ["value", "label", "index"] },
    value: { type: "string", label: "Option value" },
    label: { type: "string", label: "Option label" },
    index: { type: "integer", label: "Option index" }
  }
} satisfies JsonObject;

/**
 * `WebAutomationScrollRequest`. `maxScrolls` is required by `untilStable`, so a
 * feed cannot scroll forever. That requirement is conditional, which Core's
 * schema reader cannot read, so the scroll node's parameter contract enforces
 * it at submit with a code naming `maxScrolls`
 * (`output-nodes/scroll/parameter-contract.ts`; social r4,
 * `run-mvfq957o-40103539`, where this comment alone let it pass). Closed (`additionalProperties: false`): these are
 * every key the request has, so Core refuses a step that writes another one at
 * submit, naming the fields here, instead of the trial dispatching a scroll the
 * page cannot read (lane 3, `run-mvcvzwk1-c1d869e4`).
 */
const scrollRequestSchema = {
  type: "object",
  label: "Scroll",
  required: ["mode"],
  additionalProperties: false,
  properties: {
    mode: { type: "string", label: "Mode", enum: ["by", "toElement", "untilStable"] },
    x: { type: "number", label: "X delta" },
    y: { type: "number", label: "Y delta" },
    maxScrolls: { type: "integer", label: "Maximum scrolls" }
  }
} satisfies JsonObject;

const waitForSelectorSchema = {
  type: "object",
  required: ["selector"],
  properties: {
    ...elementProperties,
    timeoutMs: { type: "integer", label: "Timeout in ms" },
    wait: waitSchema
  }
} satisfies JsonObject;

/** `WebAutomationAssertRequest`. `expected` carries the text for `text` and the URL for `url`. */
const assertSchema = {
  type: "object",
  label: "Assertion",
  required: ["kind"],
  properties: {
    kind: { type: "string", label: "Condition", enum: ["exists", "absent", "text", "url", "visible", "enabled"] },
    expected: { type: "string", label: "Expected" },
    timeoutMs: { type: "integer", label: "Timeout in ms" }
  }
} satisfies JsonObject;

/**
 * `WebAutomationExtractListRequest`, owned by `./extraction` with the request
 * type. Its item and field elements are this file's fingerprint schema, passed
 * in so the two cannot differ and no import runs back into this module.
 */
const extractListSchema = webAutomationExtractListSchema(elementFingerprintSchema);

/** `WebAutomationNextPageRequest` (C1), owned by `./next-page` and built from this file's fingerprint schema as the list's is. */
const nextPageSchema = webAutomationNextPageSchema(elementFingerprintSchema);

/**
 * `WebAutomationExtractRead` (C3): which value of the target `web.dom.extract`
 * reads. The descriptions are the schema's own; what a model building a Flow
 * reads about the parameter, which Core does not take from this schema, is
 * `output-nodes/extract/catalog-text.ts` (t646).
 */
const extractReadSchema = {
  type: "object",
  label: "Read",
  description: "Which value of the element to read; the node hands it on as its value output.",
  required: ["mode"],
  properties: {
    mode: {
      type: "string",
      label: "Reads",
      description: "text: the visible text; value: a field's current value; attribute: the attribute named by attribute; html: the inner HTML.",
      enum: [...WEB_AUTOMATION_EXTRACT_READ_MODES]
    },
    attribute: { type: "string", label: "Attribute", description: "The attribute to read, with mode attribute only." }
  }
} satisfies JsonObject;

/**
 * `WebAutomationUploadRequest`. The content travels inline because the page,
 * not the worker, owns the file input; the domain's byte bounds
 * (`WEB_AUTOMATION_UPLOAD_MAX_FILE_BYTES`, `..._TOTAL_BYTES`) keep an action
 * command bounded on the wire.
 */
const uploadSchema = {
  type: "object",
  label: "Files",
  required: ["files"],
  properties: {
    files: {
      type: "array",
      label: "Files",
      minItems: 1,
      items: {
        type: "object",
        required: ["name", "mimeType", "contentBase64"],
        properties: {
          name: { type: "string", label: "File name" },
          mimeType: { type: "string", label: "MIME type" },
          contentBase64: { type: "string", label: "Base64 content" }
        }
      }
    }
  }
} satisfies JsonObject;

/** `WebAutomationDialogRequest`. `promptText` answers a `prompt`, and only with `accept`. */
const dialogSchema = {
  type: "object",
  label: "Dialog",
  required: ["response"],
  properties: {
    response: { type: "string", label: "Response", enum: ["accept", "dismiss"] },
    promptText: { type: "string", label: "Prompt text" }
  }
} satisfies JsonObject;

/** `WebAutomationTabRequest`. A switch names the tab by id, by the substring its URL must contain, or by its exact URL path. */
const tabSchema = {
  type: "object",
  label: "Tab",
  required: ["operation"],
  properties: {
    operation: { type: "string", label: "Operation", enum: ["open", "switch", "close"] },
    url: { type: "string", label: "URL" },
    active: { type: "boolean", label: "Activate" },
    tabId: { type: "integer", label: "Tab id" },
    urlPattern: { type: "string", label: "URL contains" },
    urlPath: { type: "string", label: "URL path" }
  }
} satisfies JsonObject;

/** `WebAutomationDownloadRequest`. Without a file name, the next download to complete is awaited. */
const downloadSchema = {
  type: "object",
  label: "Download",
  properties: {
    filename: { type: "string", label: "File name" },
    timeoutMs: { type: "integer", label: "Timeout in ms" }
  }
} satisfies JsonObject;

export const webAutomationActionDefinitions: WebAutomationActionDefinition[] = [
  {
    actionType: "web.browser.navigate",
    label: "Navigate",
    description: "Navigate a browser tab to a URL.",
    parameterSchema: {
      type: "object",
      required: ["url"],
      properties: { url: { type: "string", label: "URL" }, newTab: { type: "boolean", label: "Open in a new tab" } }
    }
  },
  {
    actionType: "web.dom.click",
    label: "Click",
    description: "Click a DOM element. Choose ensureState as an exact observed state signature for the state the instruction asks to leave. A control already showing it is not pressed and answers skipped: already_in_state.",
    parameterSchema: {
      ...selectorSchema,
      properties: {
        ...selectorSchema.properties,
        ensureState: {
          type: "object",
          label: "Ensure state",
          properties: {
            via: { type: "string", enum: ["attribute", "name", "class"] },
            attribute: { type: "string", enum: ["aria-pressed", "aria-checked", "aria-selected", "checked"] },
            to: { type: "boolean" },
            gains: { type: "array", items: { type: "string" } },
            loses: { type: "array", items: { type: "string" } }
          }
        },
        requiresChosen: requiresChosenSchema
      }
    }
  },
  {
    actionType: "web.dom.type",
    label: "Type Text",
    // Typing has always replaced the field's content (`apps/extension/src/content/action-runtime/keyboard/type-text.ts`),
    // but nothing the model read said so. R4a's second paid run (t423,
    // `run-mv2pgqkj-f3552c70`) set a box's value with a clear step and then a
    // typing step; the page put its default back once the box was emptied, so
    // the clear step failed `output_not_observed` and the build looped on it.
    description: "Enter text into an editable DOM element, replacing whatever it holds, as selecting it all and typing over it does: to set a field to a value, type the new value and never clear it first. With submit set to true it then sends the field's form, as pressing Enter does: a search typed and sent in one step.",
    // `text` is required. It was not, and that is why a recorded password step
    // replayed as a field typed empty: `payloads.ts` filled `text` with `""`
    // when the recorder had withheld the value, `hasExecutableParameters`
    // (`io/input-model.ts`) checks only the parameters this list names, so the
    // node validated, survived, ran, and reported success having typed
    // nothing. An entry the user emptied is `web.dom.clear`, never this, so a
    // type action with no text is always a value that went missing.
    //
    // A withheld value is supplied at run time instead of carried: `text` may
    // therefore also be the secret request `output-nodes/secret-binding.ts`
    // builds, which names the run input the value arrives in and never a value.
    parameterSchema: { type: "object", required: ["selector", "text"], properties: { ...elementProperties, text: { type: "string", label: "Text, or the secret request it is supplied through" }, value: { type: "string" }, submit: { type: "boolean", label: "Then send the field's form, as Enter does" }, requiresChosen: requiresChosenSchema } }
  },
  { actionType: "web.dom.clear", label: "Clear Field", description: "Clear an editable DOM element.", parameterSchema: selectorSchema },
  // Points at its element without pressing it (t903, `output-nodes/hover/`).
  { actionType: "web.dom.hover", label: "Hover", description: "Point at a DOM element without pressing it, showing what opens on hover.", parameterSchema: selectorSchema },
  {
    actionType: "web.dom.select",
    label: "Select Option",
    description: "Choose an option of a select element by value, label, or index.",
    parameterSchema: {
      type: "object",
      required: ["selector"],
      properties: { ...elementProperties, value: { type: "string" }, option: optionSelectorSchema, timeoutMs: { type: "integer", label: "Timeout in ms" } }
    }
  },
  {
    actionType: "web.dom.scroll",
    label: "Scroll",
    description: "Scroll by a delta, to an element, or until the page stops growing.",
    parameterSchema: {
      type: "object",
      properties: { ...elementProperties, x: { type: "number" }, y: { type: "number" }, smooth: { type: "boolean" }, scroll: scrollRequestSchema }
    }
  },
  {
    actionType: "web.dom.keypress",
    label: "Key Press",
    description: "Dispatch a keyboard event, with modifier keys.",
    parameterSchema: { type: "object", properties: { ...elementProperties, key: { type: "string" }, text: { type: "string" }, modifiers: keyModifiersSchema, requiresChosen: requiresChosenSchema } }
  },
  {
    actionType: "web.dom.wait_for_selector",
    // What a model reads (t432): the element is named by its handle, like every
    // element step's, so neither the label nor the description speaks of how
    // the page finds it. The action id is kept: saved Flows name it.
    label: "Wait For Element",
    description: "Wait until the element its target handle names is present, visible, enabled, or absent.",
    parameterSchema: waitForSelectorSchema
  },
  {
    actionType: "web.dom.wait_for_text",
    label: "Wait For Text",
    description: "Wait until page text appears or the page settles.",
    parameterSchema: { type: "object", required: ["text"], properties: { text: { type: "string" }, timeoutMs: { type: "integer" }, wait: waitSchema } }
  },
  {
    actionType: "web.dom.extract",
    label: "Extract",
    description: "Extract text, value, or attributes from an element.",
    // `selector` stays required, so this keeps declaring an element target. The
    // structured `extract` says which value to read; the legacy `options.mode`
    // beside it still works for a Flow that authored one.
    parameterSchema: {
      type: "object",
      required: ["selector"],
      properties: { ...elementProperties, timeoutMs: { type: "integer", label: "Timeout in ms" }, extract: extractReadSchema }
    }
  },
  {
    actionType: "web.dom.capture_snapshot",
    label: "Capture Snapshot",
    description: "Capture a structured DOM snapshot.",
    parameterSchema: { type: "object", properties: {} }
  },
  {
    actionType: "web.dom.extract_hierarchy",
    label: "Extract element",
    description: "Capture the complete safe hierarchy currently loaded beneath the published target handle. Children, attributes, hidden loaded content and accessible open boundaries are retained privately; the model receives receipts and a labelled sample. Reveal or page explicitly before reading additional content.",
    parameterSchema: selectorSchema
  },
  // The seven actions added in Week 1 (decision D6). Each parameter is named
  // and shaped as the field of `WebAutomationActionCommand` it becomes, so a
  // Flow's parameters reach the verb that runs them without being reshaped.
  {
    actionType: "web.dom.check",
    label: "Set Checked",
    description: "Set a checkbox, a radio, or an option the page shows chosen (a swatch or chip drawn apart from its like options, or a control with aria-checked, aria-pressed or aria-selected) to a requested state, pressing only when the state differs.",
    parameterSchema: {
      type: "object",
      required: ["selector"],
      properties: { ...elementProperties, checked: { type: "boolean", label: "Checked" }, timeoutMs: { type: "integer", label: "Timeout in ms" } }
    }
  },
  {
    actionType: "web.dom.assert",
    label: "Assert",
    description: "Verify a condition about the page and fail when it does not hold.",
    parameterSchema: { type: "object", required: ["assert"], properties: { ...elementProperties, assert: assertSchema } }
  },
  {
    actionType: "web.dom.extract_list",
    label: "Extract List",
    description: "Extract a field map from every item of a repeating structure, following pagination.",
    parameterSchema: { type: "object", required: ["extractList"], properties: { extractList: extractListSchema } }
  },
  {
    actionType: "web.dom.next_page",
    label: "Next page",
    description: "Show the next page of a detected list -- Next, a numbered page, Load more or scrolling -- or answer ended when there is none.",
    parameterSchema: { type: "object", required: ["nextPage"], properties: { nextPage: nextPageSchema, timeoutMs: { type: "integer", label: "Timeout in ms" } } }
  },
  {
    actionType: "web.dom.upload",
    label: "Upload Files",
    description: "Set the files of a file input.",
    parameterSchema: { type: "object", required: ["selector", "upload"], properties: { ...elementProperties, upload: uploadSchema } }
  },
  {
    actionType: "web.dom.dialog",
    label: "Answer Dialog",
    description: "Arm the answer to the next native alert, confirm, or prompt.",
    parameterSchema: { type: "object", required: ["dialog"], properties: { dialog: dialogSchema } }
  },
  {
    actionType: "web.browser.tab",
    label: "Browser Tab",
    description: "Open, switch to, or close a browser tab.",
    parameterSchema: { type: "object", required: ["tab"], properties: { tab: tabSchema } }
  },
  {
    actionType: "web.browser.download",
    label: "Await Download",
    description: "Wait for a browser download to complete.",
    parameterSchema: { type: "object", properties: { download: downloadSchema } }
  }
];
