import { isAutomationStudioAdaptiveFailureClass } from "./failure-category.js";
import { recordableActionTypes } from "./recordable-actions.js";
import { expectedActionOutcomes, expectedRecoveryRungs, scenarioCapabilities, scenarioExtractPaginationModes, scenarioStepOperations, type ScenarioExtractPaginationMode, type WebScenario } from "./scenario.js";

export type ValidationIssue = { path: string; message: string };
export type ValidationResult<T> = { valid: true; value: T } | { valid: false; issues: ValidationIssue[] };

export class ContractValidationError extends Error {
  readonly issues: ValidationIssue[];

  constructor(contract: string, issues: ValidationIssue[]) {
    super(`${contract} validation failed:\n${issues.map((issue) => `- ${issue.path}: ${issue.message}`).join("\n")}`);
    this.name = "ContractValidationError";
    this.issues = issues;
  }
}

type JsonObject = Record<string, unknown>;
type Validator = (value: unknown, path: string, issues: ValidationIssue[]) => void;

const KEBAB_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TARGET_REQUIRED = ["click", "type", "select", "waitForState", "check", "upload", "extract"];
const PATH_REQUIRED = ["navigate", "switchTab"];
const VALUE_REQUIRED = ["type", "select", "scroll", "press", "check", "upload", "waitForDownload"];
const STRING_VALUE = ["press", "upload", "waitForDownload"];

const isObject = (value: unknown): value is JsonObject => typeof value === "object" && value !== null && !Array.isArray(value);
const issue = (issues: ValidationIssue[], path: string, message: string) => issues.push({ path, message });
const checkKeys = (value: JsonObject, allowed: readonly string[], path: string, issues: ValidationIssue[]) => {
  for (const key of Object.keys(value)) if (!allowed.includes(key)) issue(issues, `${path}.${key}`, "unknown property");
};
const requiredString = (value: JsonObject, key: string, path: string, issues: ValidationIssue[]) => {
  if (typeof value[key] !== "string" || value[key].length === 0) issue(issues, `${path}.${key}`, "must be a non-empty string");
};
const optionalString = (value: JsonObject, key: string, path: string, issues: ValidationIssue[]) => {
  if (value[key] !== undefined && (typeof value[key] !== "string" || value[key].length === 0)) issue(issues, `${path}.${key}`, "must be a non-empty string when provided");
};
const validateRecordingDescription = (value: unknown, path: string, issues: ValidationIssue[]) => {
  if (value !== undefined && (typeof value !== "string" || !value.trim() || value.trim().length > 4000)) issue(issues, path, "must be an explicit nonblank demonstration description up to 4000 characters");
};
const kebabId = (value: JsonObject, path: string, issues: ValidationIssue[]) => {
  requiredString(value, "id", path, issues);
  if (typeof value.id === "string" && !KEBAB_ID.test(value.id)) issue(issues, `${path}.id`, "must be a kebab-case identifier");
};
const arrayOf = (value: unknown, path: string, issues: ValidationIssue[], validator: Validator) => {
  if (!Array.isArray(value)) return issue(issues, path, "must be an array");
  value.forEach((entry, index) => validator(entry, `${path}[${index}]`, issues));
};
const uniqueIds = (value: unknown, path: string, label: string, issues: ValidationIssue[]) => {
  if (!Array.isArray(value)) return;
  const ids = value.filter(isObject).map((entry) => entry.id);
  if (new Set(ids).size !== ids.length) issue(issues, path, `${label} ids must be unique`);
};

const validateFact: Validator = (value, path, issues) => {
  if (!isObject(value)) return issue(issues, path, "must be an object");
  checkKeys(value, ["id", "subject", "predicate", "value"], path, issues);
  requiredString(value, "id", path, issues);
  requiredString(value, "subject", path, issues);
  requiredString(value, "predicate", path, issues);
  if (!("value" in value)) issue(issues, `${path}.value`, "is required");
};

/**
 * The keys each pagination mode takes beside `mode`: the control selector it
 * needs, if any, and the bounded count it follows (`ScenarioExtractPagination`).
 * Keyed by every mode, so a new mode does not compile until its row exists.
 */
const PAGINATION_KEYS: Readonly<Record<ScenarioExtractPaginationMode, { selector?: string; count: string }>> = {
  next: { selector: "next", count: "maxPages" },
  loadMore: { selector: "control", count: "maxPages" },
  scroll: { count: "maxScrolls" },
  numbered: { selector: "pages", count: "maxPages" },
};
/** Step keys only an extract step may carry. */
const EXTRACT_ONLY = ["fields", "pagination", "minItems"];

const validatePagination = (pagination: unknown, paginationPath: string, issues: ValidationIssue[]) => {
  if (!isObject(pagination)) return issue(issues, paginationPath, "must be an object");
  // `next` is the mode when `mode` is absent (D14).
  const mode = pagination.mode === undefined ? "next" : pagination.mode;
  if (typeof mode !== "string" || !Object.hasOwn(PAGINATION_KEYS, mode)) return issue(issues, `${paginationPath}.mode`, `must be one of ${scenarioExtractPaginationModes.join(", ")}`);
  const { selector, count } = PAGINATION_KEYS[mode as ScenarioExtractPaginationMode];
  checkKeys(pagination, selector === undefined ? ["mode", count] : ["mode", selector, count], paginationPath, issues);
  if (selector !== undefined) requiredString(pagination, selector, paginationPath, issues);
  const bound = pagination[count];
  // A positive whole number is the declared fixture size; no global ceiling refuses a scenario that must read more.
  if (!Number.isInteger(bound) || Number(bound) < 1) {
    issue(issues, `${paginationPath}.${count}`, "must be a positive integer");
  }
};

const validateExtractShape = (value: JsonObject, path: string, issues: ValidationIssue[]) => {
  if (!isObject(value.fields) || Object.keys(value.fields).length === 0) issue(issues, `${path}.fields`, "must be a non-empty object for extract");
  else for (const [name, selector] of Object.entries(value.fields)) {
    if (typeof selector !== "string" || selector.length === 0) issue(issues, `${path}.fields.${name}`, "must be a non-empty selector string");
  }
  if (value.minItems !== undefined && (!Number.isInteger(value.minItems) || Number(value.minItems) < 0)) issue(issues, `${path}.minItems`, "must be a non-negative integer");
  if (value.pagination !== undefined) validatePagination(value.pagination, `${path}.pagination`, issues);
};

const validateStep: Validator = (value, path, issues) => {
  if (!isObject(value)) return issue(issues, path, "must be an object");
  checkKeys(value, ["id", "operation", "target", "value", "path", "timeoutMs", ...EXTRACT_ONLY], path, issues);
  requiredString(value, "id", path, issues);
  const operation = String(value.operation);
  if (!scenarioStepOperations.includes(value.operation as never)) issue(issues, `${path}.operation`, "has an unsupported value");
  optionalString(value, "target", path, issues);
  optionalString(value, "path", path, issues);
  if (typeof value.path === "string" && !value.path.startsWith("/")) issue(issues, `${path}.path`, "must start with /");
  if (value.value !== undefined && !["string", "number", "boolean"].includes(typeof value.value)) issue(issues, `${path}.value`, "must be a string, number, or boolean");
  if (value.timeoutMs !== undefined && (!Number.isInteger(value.timeoutMs) || Number(value.timeoutMs) < 0)) issue(issues, `${path}.timeoutMs`, "must be a non-negative integer");
  if (TARGET_REQUIRED.includes(operation) && value.target === undefined) issue(issues, `${path}.target`, `is required for ${operation}`);
  if (PATH_REQUIRED.includes(operation) && value.path === undefined) issue(issues, `${path}.path`, `is required for ${operation}`);
  if (VALUE_REQUIRED.includes(operation) && value.value === undefined) issue(issues, `${path}.value`, `is required for ${operation}`);
  if (operation === "check" && value.value !== undefined && typeof value.value !== "boolean") issue(issues, `${path}.value`, "must be a boolean for check");
  if (STRING_VALUE.includes(operation) && value.value !== undefined && (typeof value.value !== "string" || value.value.length === 0)) {
    issue(issues, `${path}.value`, `must be a non-empty string for ${operation}`);
  }
  if (operation === "extract") validateExtractShape(value, path, issues);
  else for (const key of EXTRACT_ONLY) if (value[key] !== undefined) issue(issues, `${path}.${key}`, "is allowed only for extract");
};

const validateGoal: Validator = (value, path, issues) => {
  if (!isObject(value)) return issue(issues, path, "must be an object");
  checkKeys(value, ["id", "description", "successFacts"], path, issues);
  requiredString(value, "id", path, issues);
  requiredString(value, "description", path, issues);
  arrayOf(value.successFacts, `${path}.successFacts`, issues, validateFact);
};

const validateExtraction: Validator = (value, path, issues) => {
  if (!isObject(value)) return issue(issues, path, "must be an object");
  checkKeys(value, ["step", "count", "records", "pages", "optionalFields", "truncated"], path, issues);
  requiredString(value, "step", path, issues);
  if (value.count === undefined && value.records === undefined) issue(issues, path, "needs count or records");
  if (value.count !== undefined && (!Number.isInteger(value.count) || Number(value.count) < 0)) issue(issues, `${path}.count`, "must be a non-negative integer");
  if (value.records !== undefined) arrayOf(value.records, `${path}.records`, issues, (record, recordPath, target) => {
    if (!isObject(record)) return issue(target, recordPath, "must be an object");
    // `null` is an item that holds no value for the field.
    for (const [field, text] of Object.entries(record)) if (text !== null && typeof text !== "string") issue(target, `${recordPath}.${field}`, "must be a string or null");
  });
  if (value.pages !== undefined && (!Number.isInteger(value.pages) || Number(value.pages) < 1)) issue(issues, `${path}.pages`, "must be a positive integer");
  if (value.optionalFields !== undefined) {
    arrayOf(value.optionalFields, `${path}.optionalFields`, issues, (field, fieldPath, target) => {
      if (typeof field !== "string" || field.length === 0) issue(target, fieldPath, "must be a non-empty string");
    });
    if (Array.isArray(value.optionalFields) && new Set(value.optionalFields).size !== value.optionalFields.length) issue(issues, `${path}.optionalFields`, "must contain unique values");
  }
  if (value.truncated !== undefined && typeof value.truncated !== "boolean") issue(issues, `${path}.truncated`, "must be a boolean");
};

const validateFailure: Validator = (value, path, issues) => {
  if (!isObject(value)) return issue(issues, path, "must be an object");
  checkKeys(value, ["category", "code"], path, issues);
  if (!isAutomationStudioAdaptiveFailureClass(value.category)) issue(issues, `${path}.category`, "is not a known failure category");
  optionalString(value, "code", path, issues);
};

/**
 * `expected.providerCalls`, the declaration that a run must finish without the
 * model. `count` is `0` and nothing else -- this declares an absence, not a
 * budget -- and `because` must say what is expected to absorb the failure, so
 * that the run record carries a reason a reader can weigh rather than a bare
 * exemption.
 */
const validateProviderCalls: Validator = (value, path, issues) => {
  if (!isObject(value)) return issue(issues, path, "must be an object");
  checkKeys(value, ["count", "because"], path, issues);
  if (value.count !== 0) issue(issues, `${path}.count`, "must be 0; a declaration here says the model is not consulted at all, and the per-run call caps stay the operator's");
  requiredString(value, "because", path, issues);
  if (typeof value.because === "string" && value.because.length > MAX_BECAUSE_CHARS) issue(issues, `${path}.because`, `must be at most ${MAX_BECAUSE_CHARS} characters`);
};

/** One sentence, which is what the run record has room to carry. */
const MAX_BECAUSE_CHARS = 200;

/**
 * `expected.recovery`, the declaration naming which deterministic recovery
 * must absorb the condition this scenario or variant arms.
 *
 * `absorbedBy` is held to the closed list rather than to any word, because the
 * point of the declaration is that it is compared against the rung the run
 * itself published. A word no run can write would pass validation and never
 * be met, which is the shape of an expectation that measures nothing.
 *
 * `maxAttemptsPerNode` is bounded well below any policy Core will resolve, so
 * a fixture cannot declare a ceiling so high that it is never reached.
 */
const validateRecovery: Validator = (value, path, issues) => {
  if (!isObject(value)) return issue(issues, path, "must be an object");
  checkKeys(value, ["absorbedBy", "because", "maxAttemptsPerNode"], path, issues);
  if (!(expectedRecoveryRungs as readonly string[]).includes(String(value.absorbedBy))) issue(issues, `${path}.absorbedBy`, `must be one of ${expectedRecoveryRungs.join(", ")}`);
  requiredString(value, "because", path, issues);
  if (typeof value.because === "string" && value.because.length > MAX_BECAUSE_CHARS) issue(issues, `${path}.because`, `must be at most ${MAX_BECAUSE_CHARS} characters`);
  if (value.maxAttemptsPerNode !== undefined && (!Number.isInteger(value.maxAttemptsPerNode) || Number(value.maxAttemptsPerNode) < 1 || Number(value.maxAttemptsPerNode) > MAX_ATTEMPTS_PER_NODE)) {
    issue(issues, `${path}.maxAttemptsPerNode`, `must be an integer between 1 and ${MAX_ATTEMPTS_PER_NODE}`);
  }
};

/** Far above Core's default of three attempts, and far below a ceiling nothing could reach. */
const MAX_ATTEMPTS_PER_NODE = 16;

const validateExpected: Validator = (value, path, issues) => {
  if (!isObject(value)) return issue(issues, path, "must be an object");
  checkKeys(value, ["pageFacts", "recordingEvents", "actions", "finalState", "allowedConsoleErrors", "extracted", "failure", "providerCalls", "recovery"], path, issues);
  if (value.pageFacts !== undefined) arrayOf(value.pageFacts, `${path}.pageFacts`, issues, validateFact);
  if (value.finalState !== undefined) arrayOf(value.finalState, `${path}.finalState`, issues, validateFact);
  if (value.recordingEvents !== undefined) arrayOf(value.recordingEvents, `${path}.recordingEvents`, issues, (event, eventPath, target) => {
    if (!isObject(event)) return issue(target, eventPath, "must be an object");
    checkKeys(event, ["type", "count"], eventPath, target);
    requiredString(event, "type", eventPath, target);
    if (event.count !== undefined && (!Number.isInteger(event.count) || Number(event.count) < 0)) issue(target, `${eventPath}.count`, "must be a non-negative integer");
  });
  if (value.actions !== undefined) arrayOf(value.actions, `${path}.actions`, issues, (action, actionPath, target) => {
    if (!isObject(action)) return issue(target, actionPath, "must be an object");
    checkKeys(action, ["action", "outcome"], actionPath, target);
    requiredString(action, "action", actionPath, target);
    // No lane can report a refusal as an attempt status, so "rejected" is not
    // an outcome: declare `failed` and put the refusal in `expected.failure`
    // (`web.target.not_actionable` or `web.action.rejected`, `scenario.ts`).
    if (action.outcome !== undefined && !(expectedActionOutcomes as readonly string[]).includes(String(action.outcome))) issue(target, `${actionPath}.outcome`, `must be one of ${expectedActionOutcomes.join(", ")}; a refused action is "failed" with expected.failure naming the refusal`);
  });
  if (value.allowedConsoleErrors !== undefined) arrayOf(value.allowedConsoleErrors, `${path}.allowedConsoleErrors`, issues, (entry, entryPath, target) => {
    if (typeof entry !== "string") issue(target, entryPath, "must be a string");
  });
  if (value.extracted !== undefined) arrayOf(value.extracted, `${path}.extracted`, issues, validateExtraction);
  if (value.failure !== undefined) validateFailure(value.failure, `${path}.failure`, issues);
  if (value.providerCalls !== undefined) validateProviderCalls(value.providerCalls, `${path}.providerCalls`, issues);
  if (value.recovery !== undefined) validateRecovery(value.recovery, `${path}.recovery`, issues);
};

const validateVariant: Validator = (value, path, issues) => {
  if (!isObject(value)) return issue(issues, path, "must be an object");
  checkKeys(value, ["id", "description", "arm", "expected"], path, issues);
  kebabId(value, path, issues);
  requiredString(value, "description", path, issues);
  if (!isObject(value.arm)) issue(issues, `${path}.arm`, "must be an object");
  else {
    checkKeys(value.arm, ["operation", "payload"], `${path}.arm`, issues);
    requiredString(value.arm, "operation", `${path}.arm`, issues);
  }
  validateExpected(value.expected, `${path}.expected`, issues);
};

/**
 * Every `extracted[]` entry, in a workflow's expectations and in each of its
 * variants, is judged against the extract step it names in that workflow's
 * recordingScript. The step must exist; `pages` needs a paginated step;
 * `optionalFields` must name fields of that step; and an entry expecting no
 * records (`count: 0` or `records: []`) needs the step to declare
 * `minItems: 0`, because an extract step fails on an empty list by default
 * (D4), so without it the expectation could never be met.
 */
const checkExtractionReferences = (workflow: JsonObject, path: string, issues: ValidationIssue[]) => {
  const script = Array.isArray(workflow.recordingScript) ? workflow.recordingScript.filter(isObject) : [];
  const extractSteps = new Map<unknown, JsonObject>(script.filter((step) => step.operation === "extract").map((step) => [step.id, step]));
  const check = (expected: unknown, expectedPath: string) => {
    if (!isObject(expected) || !Array.isArray(expected.extracted)) return;
    expected.extracted.forEach((entry, index) => {
      if (!isObject(entry) || typeof entry.step !== "string") return;
      const entryPath = `${expectedPath}.extracted[${index}]`;
      const step = extractSteps.get(entry.step);
      if (step === undefined) return issue(issues, `${entryPath}.step`, "must name an extract step in this workflow's recordingScript");
      if (entry.pages !== undefined && step.pagination === undefined) issue(issues, `${entryPath}.pages`, `is allowed only when step ${entry.step} paginates`);
      if (Array.isArray(entry.optionalFields) && isObject(step.fields)) {
        const fields = step.fields;
        entry.optionalFields.forEach((field, fieldIndex) => {
          if (typeof field === "string" && !Object.hasOwn(fields, field)) issue(issues, `${entryPath}.optionalFields[${fieldIndex}]`, `must name a field of step ${entry.step}`);
        });
      }
      const expectsNone = entry.count === 0 || (Array.isArray(entry.records) && entry.records.length === 0);
      if (expectsNone && step.minItems !== 0) issue(issues, entryPath, `expects no records, but step ${entry.step} fails on an empty list unless it declares minItems: 0 (D4)`);
    });
  };
  check(workflow.expected, `${path}.expected`);
  if (Array.isArray(workflow.variants)) workflow.variants.forEach((variant, index) => { if (isObject(variant)) check(variant.expected, `${path}.variants[${index}].expected`); });
};

/**
 * Every `actions[].action`, in a workflow's expectations and in each of its
 * variants, must be a type some step of the workflow's recording script can
 * yield (`recordableActionTypes`). A variant never changes the recording, so its
 * entries are judged against the same script. Any other entry is unmeetable, and
 * the Flow lane fails the row as if FluxIQ had dropped an action: W11 and W15
 * each pinned a `web.dom.extract` that no recording held. Since X5.1 an extract
 * step records a `web.dom.extract_list`, so what is unmeetable is an action no
 * step yields at all, such as a `web.dom.click` pinned on a workflow that only
 * extracts. A script with no steps is a playback goal, whose actions no
 * recording yields, so it is not judged here.
 */
const checkExpectedActionSources = (workflow: JsonObject, path: string, issues: ValidationIssue[]) => {
  const script = Array.isArray(workflow.recordingScript) ? workflow.recordingScript.filter(isObject) : [];
  if (script.length === 0) return;
  const recordable = recordableActionTypes(script);
  const check = (expected: unknown, expectedPath: string) => {
    if (!isObject(expected) || !Array.isArray(expected.actions)) return;
    expected.actions.forEach((entry, index) => {
      if (!isObject(entry) || typeof entry.action !== "string" || entry.action.length === 0 || recordable.has(entry.action)) return;
      issue(issues, `${expectedPath}.actions[${index}].action`, `names ${entry.action}, which no step of this workflow's recordingScript records; the expectation can never be met, so it is a scenario defect, not a product failure`);
    });
  };
  check(workflow.expected, `${path}.expected`);
  if (Array.isArray(workflow.variants)) workflow.variants.forEach((variant, index) => { if (isObject(variant)) check(variant.expected, `${path}.variants[${index}].expected`); });
};

/** Script, expectations, variants, extraction references and action sources shared by the primary workflow and each `workflows[]` entry. */
const validateWorkflowBody = (workflow: JsonObject, path: string, issues: ValidationIssue[]) => {
  arrayOf(workflow.recordingScript, `${path}.recordingScript`, issues, validateStep);
  uniqueIds(workflow.recordingScript, `${path}.recordingScript`, "step", issues);
  validateExpected(workflow.expected, `${path}.expected`, issues);
  if (workflow.variants !== undefined) {
    arrayOf(workflow.variants, `${path}.variants`, issues, validateVariant);
    uniqueIds(workflow.variants, `${path}.variants`, "variant", issues);
  }
  checkExtractionReferences(workflow, path, issues);
  checkExpectedActionSources(workflow, path, issues);
};

const validateWorkflow: Validator = (value, path, issues) => {
  if (!isObject(value)) return issue(issues, path, "must be an object");
  checkKeys(value, ["id", "description", "recordingDescription", "recordingScript", "expected", "variants"], path, issues);
  kebabId(value, path, issues);
  requiredString(value, "description", path, issues);
  validateRecordingDescription(value.recordingDescription, `${path}.recordingDescription`, issues);
  if (Array.isArray(value.recordingScript) && value.recordingScript.length === 0) issue(issues, `${path}.recordingScript`, "must contain at least one step");
  validateWorkflowBody(value, path, issues);
};

/** A replay secret declaration: a kebab-case id and the recording step whose recorded value it replaces. */
const validateSecret: Validator = (value, path, issues) => {
  if (!isObject(value)) return issue(issues, path, "must be an object");
  checkKeys(value, ["id", "step"], path, issues);
  kebabId(value, path, issues);
  requiredString(value, "step", path, issues);
};

const validateEvidencePolicy: Validator = (value, path, issues) => {
  if (!isObject(value)) return issue(issues, path, "must be an object");
  checkKeys(value, ["screenshots", "trace", "video", "sampleFps", "reviewRequired"], path, issues);
  if (value.screenshots !== undefined && !["none", "checkpoints", "events"].includes(String(value.screenshots))) issue(issues, `${path}.screenshots`, "has an unsupported value");
  for (const key of ["trace", "video"] as const) if (value[key] !== undefined && !["off", "failure", "always"].includes(String(value[key]))) issue(issues, `${path}.${key}`, "has an unsupported value");
  if (value.sampleFps !== undefined && (typeof value.sampleFps !== "number" || !Number.isFinite(value.sampleFps) || value.sampleFps < 0 || value.sampleFps > 1)) issue(issues, `${path}.sampleFps`, "must be between 0 and 1");
  if (value.reviewRequired !== undefined && typeof value.reviewRequired !== "boolean") issue(issues, `${path}.reviewRequired`, "must be a boolean");
};

export function validateWebScenario(input: unknown): ValidationResult<WebScenario> {
  const issues: ValidationIssue[] = [];
  if (!isObject(input)) return { valid: false, issues: [{ path: "$", message: "must be an object" }] };
  checkKeys(input, ["schemaVersion", "id", "title", "recordingDescription", "tags", "seed", "startPath", "capabilities", "networkPolicy", "recordingScript", "playbackGoal", "expected", "variants", "workflows", "secrets", "evidencePolicy"], "$", issues);
  validateRecordingDescription(input.recordingDescription, "$.recordingDescription", issues);
  if (input.schemaVersion !== "0.1") issue(issues, "$.schemaVersion", "must equal 0.1");
  kebabId(input, "$", issues);
  requiredString(input, "title", "$", issues);
  arrayOf(input.tags, "$.tags", issues, (tag, path, target) => { if (typeof tag !== "string" || tag.length === 0) issue(target, path, "must be a non-empty string"); });
  if (Array.isArray(input.tags) && new Set(input.tags).size !== input.tags.length) issue(issues, "$.tags", "must contain unique values");
  if (!Number.isInteger(input.seed) || Number(input.seed) < 0 || Number(input.seed) > 0xffffffff) issue(issues, "$.seed", "must be an unsigned 32-bit integer");
  requiredString(input, "startPath", "$", issues);
  if (typeof input.startPath === "string" && !input.startPath.startsWith("/")) issue(issues, "$.startPath", "must start with /");
  arrayOf(input.capabilities, "$.capabilities", issues, (capability, path, target) => { if (!scenarioCapabilities.includes(capability as never)) issue(target, path, "is not a supported capability"); });
  if (Array.isArray(input.capabilities) && new Set(input.capabilities).size !== input.capabilities.length) issue(issues, "$.capabilities", "must contain unique values");
  if (!["loopback-only", "allowlisted-real-site"].includes(String(input.networkPolicy))) issue(issues, "$.networkPolicy", "has an unsupported value");
  validateWorkflowBody(input, "$", issues);
  if (Array.isArray(input.recordingScript) && input.recordingScript.length === 0 && input.playbackGoal === undefined) issue(issues, "$.recordingScript", "may be empty only when playbackGoal is defined");
  if (input.workflows !== undefined) {
    arrayOf(input.workflows, "$.workflows", issues, validateWorkflow);
    uniqueIds(input.workflows, "$.workflows", "workflow", issues);
  }
  if (input.secrets !== undefined) {
    arrayOf(input.secrets, "$.secrets", issues, validateSecret);
    uniqueIds(input.secrets, "$.secrets", "secret", issues);
  }
  if (input.playbackGoal !== undefined) validateGoal(input.playbackGoal, "$.playbackGoal", issues);
  if (input.evidencePolicy !== undefined) validateEvidencePolicy(input.evidencePolicy, "$.evidencePolicy", issues);
  return issues.length === 0 ? { valid: true, value: input as WebScenario } : { valid: false, issues };
}

export function assertWebScenario(input: unknown): asserts input is WebScenario {
  const result = validateWebScenario(input);
  if (!result.valid) throw new ContractValidationError("WebScenario", result.issues);
}

export function parseWebScenarioJson(json: string): WebScenario {
  let input: unknown;
  try {
    input = JSON.parse(json);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new ContractValidationError("WebScenario", [{ path: "$", message: `invalid JSON: ${detail}` }]);
  }
  assertWebScenario(input);
  return input;
}
