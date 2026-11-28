const navigationRoles = new Set(['navigation', 'toolbar', 'menu', 'menubar', 'tablist']);
const navigationTags = new Set(['nav', 'header', 'footer']);
const controlTags = new Set(['button', 'input', 'select', 'option', 'textarea', 'label']);
const controlRoles = new Set(['button', 'combobox', 'checkbox', 'radio', 'switch', 'textbox', 'slider', 'spinbutton']);

function shape(node, depth = 0) {
  if (node.text !== undefined) return '#';
  if (depth >= 2) return node.tag;
  const parts = node.children.map((child) => shape(child, depth + 1));
  return `${node.tag}(${parts.filter((part, i) => part !== parts[i - 1]).join(',')})`;
}

function record(node) {
  if (!node.tag || controlTags.has(node.tag) || controlRoles.has(node.attributes.role)) return false;
  let textLeaves = 0;
  let textCharacters = 0;
  let structures = 0;
  let hasInput = false;
  let outsideControlText = 0;
  function visit(child, inControl = false) {
    if (child.text !== undefined) {
      textLeaves += 1;
      textCharacters += child.text.length;
      if (!inControl) outsideControlText += child.text.length;
    } else {
      if (['input', 'select', 'textarea'].includes(child.tag)) hasInput = true;
      if (['article', 'h1', 'h2', 'h3', 'h4', 'p', 'img', 'td'].includes(child.tag)) structures += 1;
      const control = inControl || controlTags.has(child.tag) || controlRoles.has(child.attributes.role);
      child.children.forEach((node) => visit(node, control));
    }
  }
  visit(node);
  if (hasInput && structures === 0) return false;
  return outsideControlText > 0 && textLeaves >= 2 && textCharacters >= 12 && (structures > 0 || !['a', 'span'].includes(node.tag));
}

/** Finds contiguous repeated sibling records; never groups navigation or controls alone. */
export function findListGroups(root) {
  const groups = new Map();
  let sequence = 0;
  function visit(parent, inNavigation) {
    if (!parent.tag) return;
    const blocked = inNavigation || navigationTags.has(parent.tag) || navigationRoles.has(parent.attributes.role);
    const children = parent.children;
    if (!blocked && children.length >= 6) {
      const signatures = children.map((node) => shape(node));
      const classes = children.map((node) => node.attributes?.class?.trim() ? `${node.tag}.${node.attributes.class.trim().split(/\s+/u).sort().join('.')}` : null);
      let start = 0;
      while (start < children.length) {
        let best = null;
        for (let width = 1; width <= 4; width += 1) {
          if (!children.slice(start, start + width).some(record)) continue;
          let count = 1;
          while (start + (count + 1) * width <= children.length && signatures.slice(start, start + width).every((signature, offset) => signature === signatures[start + count * width + offset] || classes[start + offset] && classes[start + offset] === classes[start + count * width + offset])) count += 1;
          if (count >= 6 && (!best || count * width > best.count * best.width)) best = { start, width, count };
        }
        if (!best) {
          start += 1;
          continue;
        }
        const group = { id: `list${++sequence}`, parent: parent.handle, ...best };
        const existing = groups.get(parent) || [];
        existing.push(group);
        groups.set(parent, existing);
        start += best.width * best.count;
      }
    }
    children.forEach((child) => visit(child, blocked));
  }
  visit(root, false);
  return groups;
}
