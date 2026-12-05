// The page in a model's whole request: opened through Core's evidence runtime as
// a live call would be, packed with the person's words by Core, and projected as
// the provider is sent it. What the request says is compared with what went in.

const SCOPE = { projectId: "project.proof", flowId: "flow.proof" };
const SESSION = { sessionId: "session.proof", clientId: "client.proof", clientType: "web", name: "Proof", status: "ready", connectedAt: 1, lastSeenAt: 1, capabilities: [] };
/** Node and run ids, which are each run's own. */
const IDS = /\[(?:run-)?n[a-z2-7]+\]|"run-n[a-z2-7]+"/gu;

/**
 * @param {object} core what `loadCore` gives
 * @param {object} view the page's view
 * @param {string} first the same view as Core renders it first, ids apart
 */
export async function checkRequest(core, view, first) {
  const { runtime, opened } = await openPage(core, view);
  const said = opened.evidence.view;
  const words = hiddenWords(core.webEnvironment, view);
  const instruction = `Follow the instructions, step by step, for the input on view 128: ${words.join(" | ")}`;
  const turn = `I meant these: ${words.join(", ")}`;
  const decision = await sent(core, runtime, { taskKind: "evidence_tool_decision", instructions: instructionsOf(instruction), evidenceLoop: loopOf(opened.evidence) });
  const judged = await sent(core, runtime, { taskKind: "loop_verification", runId: "run.proof", instructions: instructionsOf(instruction), conversation: [{ turnId: "turn.1", ordinal: 1, author: "person", text: turn }], resultSummary: { startView: { view: said }, endView: { view: said } } });
  const read = decision.sent.evidenceLoop.evidence[0].value.view;
  const lines = new Set(read.split("\n"));
  return {
    missingLines: said.split("\n").filter((line) => !lines.has(line)),
    sameAsFirstView: said.replace(IDS, "[id]") === first.replace(IDS, "[id]"),
    changed: [decision, judged].filter(({ packed, sent: received }) => JSON.stringify(packed) !== JSON.stringify(received)).length,
    withheld: [decision, judged].reduce((count, { packed, sent: received }) => count + marksIn(received) - marksIn(packed), 0),
    instructions: [decision, judged].every(({ sent: received }) => JSON.stringify(received.instructions ?? null).includes(JSON.stringify(instruction).slice(1, -1))),
    person: judged.sent.conversation?.turns?.[0]?.text === turn,
    hiddenWords: words.length
  };
}

/** Whether a page's whole request says everything that went into it, unchanged. */
export const requestWhole = (request) => request.missingLines.length === 0 && request.sameAsFirstView && request.changed === 0 && request.withheld === 0 && request.instructions && request.person;

/** The page reported by its client and opened by a call, as Core's evidence loop opens one. */
async function openPage(core, view) {
  const { webEnvironment: environment } = core;
  const names = core.environmentNames(environment);
  const rules = core.environmentNodeRules(environment);
  const handlers = new Set();
  const session = { ...SESSION, capabilities: [] };
  const port = { sessions: () => [session], onEvent: (handler) => (handlers.add(handler), () => handlers.delete(handler)), execute: async () => { throw new Error("The proof acts on nothing."); } };
  const store = new core.EnvironmentViewStore(environment, names, port);
  store.listen();
  const context = { environment, rules, names, store, port, views: new core.EnvironmentRunViews(rules) };
  const runtime = core.environmentEvidenceRuntime(context, core.environmentSystemInstructions(environment));
  const payload = { state: { view: JSON.parse(JSON.stringify(view)) }, metadata: { domainId: names.domainId, inputId: `${names.domainId}.view` } };
  for (const handler of handlers) handler({ type: "client.state_update", session, message: { id: "message.1", type: "client.state_update", protocolVersion: "1", timestamp: 1, payload } });
  const opened = await runtime.executeTool({ ...SCOPE, callId: "initial.core.show_more", toolId: "core.show_more", value: {}, permission: async () => ({ permitted: true }) });
  if (typeof opened.evidence?.view !== "string") throw new Error(`The page was not opened: ${JSON.stringify(opened.evidence)}`);
  return { runtime, opened };
}

/** A request as Core packs it, and as the provider receives it. */
async function sent(core, runtime, input) {
  const packed = core.packAutomationStudioLlmContext({ ...SCOPE, deniedEvidenceKeys: runtime.deniedEvidenceKeys, ...input });
  let received;
  const runTask = async (request) => {
    received = request.context;
    return { ok: true };
  };
  const provider = { metadata: { provider: "proof", model: "proof" }, runTask };
  await core.automationStudioLlmProviderWithModelProjection(provider, runtime.projectForModel).runTask({ requestId: "proof", taskKind: input.taskKind, context: packed });
  return { packed, sent: received };
}

function instructionsOf(body) {
  return [{ schemaVersion: "0.1", instructionId: "instruction.person", ...SCOPE, scope: { kind: "flow", ...SCOPE }, title: "What to do", body, status: "active", priority: 1, revision: 1, createdAt: 1, updatedAt: 1 }];
}

function loopOf(value) {
  const schema = { type: "object", properties: { attributes: { type: "object", properties: { input: { type: "string" } } } } };
  return { iteration: 1, tools: [{ toolId: "core.show_more", description: "Show more.", inputSchema: schema, effect: "observe" }], evidence: [{ callId: "initial", toolId: "core.show_more", value }], decisionSchema: schema, completionSchema: schema, canComplete: false };
}

/** Every value of the page the model is not shown, as words a person could as well have written. */
function hiddenWords(environment, view) {
  const words = new Set();
  const take = (value) => {
    if (typeof value === "string" && value.trim() !== "" && value.length <= 80) words.add(value);
    else if (typeof value === "object" && value !== null) Object.values(value).forEach(take);
  };
  const visit = (node) => {
    for (const [name, value] of Object.entries(node.attributes)) if (!Object.hasOwn(environment.attributes, name) || environment.attributes[name]?.showToModel === false) take(value);
    node.children?.forEach(visit);
  };
  view.nodes.forEach(visit);
  return [...words];
}

const marksIn = (value) => JSON.stringify(value).split(/withheld/iu).length - 1;
