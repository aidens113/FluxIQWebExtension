// One recorded page, built through the product's own environment-view builder,
// named and rendered by Core, accounted for, and packed into a request.

import { buildDomFromCapture, withCaptureDomGlobals } from "./capture-dom.mjs";
import { captureTree, childElements } from "./capture-tree.mjs";
import { accountFor } from "./check/account.mjs";
import { checkIdentity } from "./check/identity.mjs";
import { checkRequest } from "./check/request.mjs";
import { sizeOf, spentOn } from "./measure/sizes.mjs";

/** The whole view, with no run collapsed. */
const UNLIMITED = Number.MAX_SAFE_INTEGER;
/** Any key of Core's length: the ids are compared with each other, never read. */
const KEY = new Uint8Array(32).fill(11);

/** Builds the `EnvironmentView` using the product's `captureEnvironmentView` + `mergeFrameEnvironmentViews`. */
export function buildProductView(core, capture) {
  const tree = captureTree(capture.tree);
  const { topDoc, childFrames, domToRaw } = buildDomFromCapture(capture);

  const topView = withCaptureDomGlobals(topDoc, () =>
    core.captureEnvironmentView({ frameId: 0, document: topDoc })
  );

  const refByElement = new Map();
  const collectRefMap = (nodes) => {
    for (const node of nodes) {
      const el = core.resolveEnvironmentRef(node.ref);
      if (el) refByElement.set(el, node.ref);
      if (node.children) collectRefMap(node.children);
    }
  };
  collectRefMap(topView.nodes);

  const childViews = childFrames.map(({ frameId, frameElement, doc }) => {
    const childView = withCaptureDomGlobals(doc, () =>
      core.captureEnvironmentView({ frameId, document: doc })
    );
    return { frameId, frameRef: refByElement.get(frameElement), view: childView };
  });

  const view = childViews.length > 0 ? core.mergeFrameEnvironmentViews(topView, childViews) : topView;

  const refByRaw = new Map();
  const mapNodesToRaw = (nodes) => {
    for (const node of nodes) {
      const domEl = core.resolveEnvironmentRef(node.ref);
      const rawEl = domEl ? domToRaw.get(domEl) : undefined;
      if (rawEl) refByRaw.set(rawEl, node.ref);
      if (node.children) mapNodesToRaw(node.children);
    }
  };
  mapNodesToRaw(view.nodes);

  const carrier = inferCarriers(tree, refByRaw);
  return { view, carrier, tree, refByRaw };
}

/**
 * @param {object} core what `loadCore` gives
 * @param {object} capture one `capture.json`
 * @param {Readonly<Record<string, string>>} recorded the recorded renderings, by name
 */
export async function provePage(core, capture, recorded) {
  const { webEnvironment: environment } = core;
  const built = buildProductView(core, capture);
  const checked = core.checkEnvironmentView(environment, built.view);
  if (!checked.ok) throw new Error(`The view breaks the definition: ${JSON.stringify(checked.issues.slice(0, 5))}`);
  core.environmentViewSchema.parse(JSON.parse(JSON.stringify(built.view)));
  const ids = new core.EnvironmentNodeIds(core.environmentNodeRules(environment), KEY).assign(built.view);
  const whole = core.renderEnvironmentView(built.view, ids, { attributes: environment.attributes, tokenAllowance: UNLIMITED });
  const session = new core.EnvironmentViewSession({ attributes: environment.attributes, identity: environment.identity });
  const first = session.update(built.view, ids);
  const more = first.runs.map((run) => {
    const range = session.showMore({ run: run.id, startIndex: run.shown.endIndexExclusive, endIndexExclusive: run.total });
    if (!range.ok) throw new Error(`The rest of ${run.id} cannot be read: ${range.code}`);
    return range.text;
  });
  const size = (text) => sizeOf(text, core.estimateTokensFromBytes);
  return {
    built,
    texts: { whole: whole.text, first: first.text },
    account: accountFor({ ...built, ids, text: first.text, more, screened: core.screenedEnvironmentViewText }),
    identity: checkIdentity(core, built.view, KEY),
    request: await checkRequest(core, built.view, first.text),
    runs: first.runs.map((run) => ({ kind: run.nodes[0].attributes.kind, total: run.total, shown: run.shown.endIndexExclusive })),
    allowance: first.allowanceEstimatedTokens,
    sizes: { whole: size(whole.text), first: size(first.text), ...Object.fromEntries(Object.entries(recorded).map(([name, text]) => [name, size(text)])) },
    spent: spentOn(whole.text)
  };
}

function inferCarriers(tree, nodeByRaw) {
  const carrier = new Map();
  const findFieldIn = (root) => {
    for (const child of childElements(root)) {
      if (["input", "select", "textarea"].includes(child.tag)) return child;
      const deep = findFieldIn(child);
      if (deep) return deep;
    }
    return undefined;
  };

  for (const element of tree.elements) {
    if (nodeByRaw.has(element)) continue;
    if (element.tag === "option" || element.tag === "optgroup") {
      let anc = tree.parents.get(element);
      while (anc && anc.tag !== "select") anc = tree.parents.get(anc);
      if (anc && nodeByRaw.has(anc)) carrier.set(element, anc);
      continue;
    }
    for (let anc = element; anc; anc = tree.parents.get(anc)) {
      if (nodeByRaw.has(anc)) {
        carrier.set(element, anc);
        break;
      }
      if (anc.tag === "label") {
        const named = anc.attributes.for;
        const field = named ? tree.byId.get(named) : findFieldIn(anc);
        if (field && nodeByRaw.has(field)) {
          carrier.set(element, field);
          break;
        }
      }
    }
  }
  return carrier;
}
