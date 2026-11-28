import { findListGroups } from './lists.mjs';

const semantic = new Set(['main', 'nav', 'header', 'footer', 'section', 'article', 'aside', 'form', 'fieldset', 'legend', 'details', 'summary', 'dialog', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'p', 'blockquote', 'pre', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'iframe']);
const controls = new Set(['a', 'button', 'input', 'select', 'option', 'textarea', 'summary']);
const controlRoles = new Set(['button', 'link', 'checkbox', 'radio', 'switch', 'textbox', 'combobox', 'listbox', 'option', 'tab', 'menuitem', 'slider', 'spinbutton', 'treeitem']);
const allowed = new Set(['role', 'aria-label', 'aria-expanded', 'aria-pressed', 'aria-checked', 'aria-selected', 'aria-current', 'aria-disabled', 'aria-required', 'aria-invalid', 'aria-valuenow', 'aria-valuemin', 'aria-valuemax', 'aria-valuetext', 'alt', 'title', 'placeholder', 'type', 'name', 'required', 'readonly', 'multiple', 'open', 'min', 'max', 'step', 'accept', 'for']);
const sensitive = /(?:password|passwd|secret|token|authorization|credential|bearer|api[-_]?key|session[-_]?id|csrf|xsrf|otp|one[-_]?time|credit[-_]?card|card[-_]?number|security[-_]?code|cvv|cc[-_](?:number|csc|exp))/iu;
const tracking = /^(?:utm_.+|fbclid|gclid|msclkid|mc_.+|referrer|tracking|ref)$/iu;
const quote = (value) => JSON.stringify(String(value));

function shortUrl(value) {
  try {
    const url = new URL(value, 'https://relative.invalid');
    if (!['https:', 'http:', 'mailto:', 'tel:'].includes(url.protocol)) return '[non-http target]';
    if (url.protocol === 'mailto:' || url.protocol === 'tel:') return url.protocol;
    url.username = '';
    url.password = '';
    for (const key of [...url.searchParams.keys()]) {
      if (sensitive.test(key) || tracking.test(key) || /^(?:auth|key|code|sid|signature|sig|jwt)$/iu.test(key)) url.searchParams.delete(key);
    }
    url.hash = '';
    let output = url.hostname === 'relative.invalid' ? url.pathname + url.search : url.origin + url.pathname + url.search;
    if (output.length > 110) output = `${output.slice(0, 74)}…${output.slice(-25)}`;
    return output;
  } catch { return '[invalid target]'; }
}

/** Lean measurement projection, deliberately separate from product code. */
export function serializeLeanPage(tree, { listLimit = Infinity } = {}) {
  if (!(listLimit === Infinity || Number.isInteger(listLimit) && listLimit > 0)) throw new Error('listLimit must be a positive integer or Infinity');
  const groups = findListGroups(tree);
  const lines = [];
  const categories = { text: 0, controls: 0, urls: 0, semantics: 0, structure: 0, listNotices: 0 };
  const lists = [];
  const handles = [];
  const controlHandles = [];
  const textFragments = [];
  let omittedElements = 0;
  let collapsedWrappers = 0;
  function add(parts) {
    for (const [category, value] of parts) categories[category] += value.length;
    lines.push(parts.map((part) => part[1]).join(''));
  }
  function attributes(node) {
    const output = [];
    for (const [key, value] of Object.entries(node.attributes)) {
      if (allowed.has(key) && key !== 'for' && value !== '') output.push(`${key}=${quote(value)}`);
      else if (allowed.has(key) && value === '') output.push(key);
    }
    if (node.value !== undefined) {
      const identity = [node.attributes.type, node.attributes.name, node.attributes.id, node.attributes.autocomplete, node.attributes['aria-label']].filter(Boolean).join(' ');
      output.push(`value=${quote(sensitive.test(identity) ? '[redacted]' : Array.isArray(node.value) ? node.value.join(', ') : node.value)}`);
    }
    if (node.checked !== undefined) output.push(`checked=${node.checked}`);
    if (node.selected !== undefined) output.push(`selected=${node.selected}`);
    if (node.disabled) output.push('disabled');
    if (node.frameUnavailable) output.push('content=unavailable-cross-origin-or-unloaded');
    return output;
  }
  function countElements(node) {
    if (!node.tag) return 0;
    return 1 + node.children.reduce((count, child) => count + countElements(child), 0);
  }
  function visit(node, depth) {
    const indent = ' '.repeat(depth);
    if (node.text !== undefined) {
      textFragments.push(node.text);
      add([['structure', indent], ['text', node.text], ['structure', '\n']]);
      return;
    }
    const own = node.visible === false ? [] : attributes(node);
    const isControl = node.visible !== false && (controls.has(node.tag) || controlRoles.has(node.attributes.role) || node.attributes.contenteditable === 'true' || node.attributes.tabindex !== undefined || Object.keys(node.attributes).some((key) => /^on(?:click|change|input|submit|keydown)$/u.test(key)));
    const ownGroups = groups.get(node) || [];
    const keep = node.visible !== false && (semantic.has(node.tag) || isControl || own.length > 0 || ownGroups.length > 0);
    if (keep) {
      handles.push(node.handle);
      if (isControl) controlHandles.push(node.handle);
      const parts = [['structure', `${indent}${node.tag} @${node.handle}`]];
      if (own.length) parts.push([isControl ? 'controls' : 'semantics', ` ${own.join(' ')}`]);
      if (node.attributes.href) parts.push(['urls', ` href=${quote(shortUrl(node.attributes.href))}`]);
      if (node.tag === 'iframe' && node.attributes.src) parts.push(['urls', ` src=${quote(shortUrl(node.attributes.src))}`]);
      parts.push(['structure', '\n']);
      add(parts);
    } else collapsedWrappers += 1;
    const nextDepth = depth + (keep ? 1 : 0);
    let position = 0;
    while (position < node.children.length) {
      const group = ownGroups.find((item) => item.start === position);
      if (!group) {
        visit(node.children[position], nextDepth);
        position += 1;
        continue;
      }
      const shown = Math.min(group.count, listLimit);
      lists.push({ id: group.id, parent: group.parent, captured: group.count, shown, recordWidth: group.width });
      add([['listNotices', `${' '.repeat(nextDepth)}[${group.id}: ${group.count} records captured, ${shown} shown${shown < group.count ? `; ${group.count - shown} more captured; request more ${group.id}` : ''}]\n`]]);
      for (let i = 0; i < shown * group.width; i += 1) visit(node.children[position + i], nextDepth + 1);
      for (let i = shown * group.width; i < group.count * group.width; i += 1) omittedElements += countElements(node.children[position + i]);
      position += group.count * group.width;
    }
  }
  add([['listNotices', 'Use the data shown first. All list records are captured; request more of a named list when needed.\n']]);
  visit(tree, 0);
  const text = lines.join('');
  return { text, categories, lists, handles, controlHandles, textFragments, collapsedWrappers, omittedElements, characters: text.length, estimatedTokens: Math.ceil(text.length / 3.5), tokenMethod: 'estimate: characters / 3.5; not a model tokenizer' };
}
