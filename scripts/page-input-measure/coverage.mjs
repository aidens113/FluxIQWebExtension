import { findListGroups } from './lists.mjs';

/** Verifies unlimited projection and keeps controls outside repeat groups in every variant. */
export function checkProjectionCoverage(tree, projection) {
  const fragments = new Map();
  const controls = [];
  const tags = new Set(['a', 'button', 'input', 'select', 'option', 'textarea', 'summary']);
  const roles = new Set(['button', 'link', 'checkbox', 'radio', 'switch', 'textbox', 'combobox', 'listbox', 'option', 'tab', 'menuitem', 'slider', 'spinbutton', 'treeitem']);
  function visit(node) {
    if (node.text !== undefined) {
      fragments.set(node.text, (fragments.get(node.text) || 0) + 1);
      return;
    }
    if (node.visible !== false && (tags.has(node.tag) || roles.has(node.attributes.role) || node.attributes.contenteditable === 'true' || node.attributes.tabindex !== undefined || Object.keys(node.attributes).some((key) => /^on(?:click|change|input|submit|keydown)$/u.test(key)))) controls.push(node.handle);
    node.children.forEach(visit);
  }
  visit(tree);
  const capturedTextFragments = [...fragments.values()].reduce((sum, value) => sum + value, 0);
  for (const fragment of projection.textFragments) fragments.set(fragment, (fragments.get(fragment) || 0) - 1);
  const missingTextFragments = [...fragments.values()].reduce((sum, value) => sum + Math.max(0, value), 0);
  const addedTextFragments = [...fragments.values()].reduce((sum, value) => sum + Math.max(0, -value), 0);
  const emitted = new Set(projection.controlHandles);
  const missingControls = controls.filter((handle) => !emitted.has(handle));
  const insideLists = new Set();
  function markRecord(node) {
    if (!node.tag) return;
    insideLists.add(node.handle);
    node.children.forEach(markRecord);
  }
  for (const [parent, groups] of findListGroups(tree)) {
    for (const group of groups) parent.children.slice(group.start, group.start + group.width * group.count).forEach(markRecord);
  }
  const missingControlsOutsideLists = missingControls.filter((handle) => !insideLists.has(handle)).length;
  return { capturedTextFragments, emittedTextFragments: projection.textFragments.length, missingTextFragments, addedTextFragments, capturedControls: controls.length, emittedControls: emitted.size, missingControls: missingControls.length, missingControlsOutsideLists, exactUnlimited: missingTextFragments === 0 && addedTextFragments === 0 && missingControls.length === 0 };
}
