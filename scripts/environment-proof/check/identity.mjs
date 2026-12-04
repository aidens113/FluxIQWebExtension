// Whether a page's ids hold: no two nodes of one view share one, and the same
// page reported again (a fresh copy of it, with the client's own refs changed)
// keeps every one, in the same run and in another under the same key.

/** @param {object} core @param {object} view */
export function checkIdentity(core, view, key) {
  const rules = core.environmentNodeRules(core.webEnvironment);
  const run = new core.EnvironmentNodeIds(rules, key);
  const first = listed(view, run.assign(view));
  const started = performance.now();
  const copy = withOtherRefs(structuredClone(view));
  const again = listed(copy, run.assign(copy));
  const milliseconds = Math.round(performance.now() - started);
  const fresh = structuredClone(view);
  const elsewhere = listed(fresh, new core.EnvironmentNodeIds(rules, key).assign(fresh));
  return {
    nodes: first.length,
    shared: first.length - new Set(first).size,
    changedAgain: first.filter((id, index) => again[index] !== id).length,
    changedInAnotherRun: first.filter((id, index) => elsewhere[index] !== id).length,
    again: milliseconds
  };
}

function walk(view, see) {
  const visit = (node) => {
    see(node);
    node.children?.forEach(visit);
  };
  view.nodes.forEach(visit);
}

function listed(view, ids) {
  const out = [];
  walk(view, (node) => out.push(ids.get(node)));
  return out;
}

function withOtherRefs(view) {
  walk(view, (node) => {
    node.ref = `again-${node.ref}`;
  });
  return view;
}
