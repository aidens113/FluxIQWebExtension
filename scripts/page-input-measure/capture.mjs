/** Runs in a page, with no external imports or product dependencies. */
export function capturePage() {
  let sequence = 0;
  const slots = new WeakMap();
  const coverage = { openShadowRoots: 0, sameOriginFrames: 0, inaccessibleFrames: 0, hiddenElements: 0 };
  const skipped = new Set(['script', 'style', 'template', 'noscript', 'meta', 'link', 'head']);
  const normalize = (value) => String(value ?? '').replace(/\s+/gu, ' ').trim();
  const counts = {
    elements: document.querySelectorAll('*').length,
    outerHtmlCharacters: document.documentElement.outerHTML.length,
    scriptStyleCharacters: [...document.querySelectorAll('script,style')].reduce((n, element) => n + element.textContent.length, 0),
    classStyleAttributeCharacters: 0,
    dataAttributeCharacters: 0,
    imageSourceCharacters: 0,
  };
  for (const element of document.querySelectorAll('*')) {
    for (const attribute of element.attributes) {
      if (attribute.name === 'class' || attribute.name === 'style') counts.classStyleAttributeCharacters += attribute.name.length + attribute.value.length + 4;
      if (attribute.name.startsWith('data-')) counts.dataAttributeCharacters += attribute.name.length + attribute.value.length + 4;
      if (['src', 'srcset'].includes(attribute.name) && ['img', 'source', 'svg', 'image'].includes(element.localName)) counts.imageSourceCharacters += attribute.value.length;
    }
  }
  function walk(element) {
    const tag = element.localName;
    if (skipped.has(tag) || (tag === 'input' && element.type === 'hidden')) return null;
    const style = element.ownerDocument.defaultView.getComputedStyle(element);
    if (style.display === 'none' || Number(style.opacity) === 0) {
      coverage.hiddenElements += 1 + element.querySelectorAll('*').length;
      return null;
    }
    const attributes = Object.fromEntries([...element.attributes].map((attribute) => [attribute.name, attribute.value]));
    if (attributes['aria-labelledby']) {
      const name = attributes['aria-labelledby'].split(/\s+/u).map((id) => normalize(element.ownerDocument.getElementById(id)?.textContent)).filter(Boolean).join(' ');
      if (name) attributes['aria-label'] ||= name;
    }
    const node = { tag, handle: `t${++sequence}`, attributes, children: [] };
    const ownVisible = !['hidden', 'collapse'].includes(style.visibility);
    if (!ownVisible) node.visible = false;
    if (tag === 'slot') slots.set(element, node);
    if (['input', 'textarea'].includes(tag)) node.value = element.value;
    if (tag === 'select') node.value = [...element.selectedOptions].map((option) => option.value);
    if (tag === 'input' && ['checkbox', 'radio'].includes(element.type)) node.checked = element.checked;
    if ('disabled' in element && element.disabled) node.disabled = true;
    if (tag === 'option') node.selected = element.selected;
    if (tag !== 'textarea') {
      const source = element.shadowRoot || element;
      if (element.shadowRoot) coverage.openShadowRoots += 1;
      for (const child of source.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
          const text = normalize(child.textContent);
          if (ownVisible && text) node.children.push({ text });
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          const next = walk(child);
          if (next) node.children.push(next);
        }
      }
      if (element.shadowRoot) {
        for (const slot of element.shadowRoot.querySelectorAll('slot')) {
          const assigned = slot.assignedNodes({ flatten: true });
          const slotNode = slots.get(slot);
          if (!slotNode || !assigned.length) continue;
          slotNode.children = assigned.flatMap((child) => {
            if (child.nodeType === Node.TEXT_NODE) return normalize(child.textContent) ? [{ text: normalize(child.textContent) }] : [];
            if (child.nodeType === Node.ELEMENT_NODE) return [walk(child)].filter(Boolean);
            return [];
          });
        }
      }
    }
    if (tag === 'iframe') {
      try {
        const root = element.contentDocument?.body;
        if (!root) throw new Error('inaccessible');
        coverage.sameOriginFrames += 1;
        const frame = walk(root);
        if (frame) node.children.push(frame);
      } catch {
        coverage.inaccessibleFrames += 1;
        node.frameUnavailable = true;
      }
    }
    return ownVisible || node.children.length ? node : null;
  }
  return { tree: walk(document.body || document.documentElement), counts, coverage };
}
