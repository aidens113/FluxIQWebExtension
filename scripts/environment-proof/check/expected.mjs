// What a recorded page holds that its view must show: every text, every word its
// author wrote for a reader on an element, what its fields hold, and every
// control. Read from the capture alone, so the builder cannot leave one out of
// the question.

const READER_ATTRIBUTES = ["aria-label", "alt", "title", "placeholder", "aria-description", "aria-valuetext"];
const CONTROL_TAGS = new Set(["a", "button", "input", "select", "option", "textarea", "summary"]);
const CONTROL_ROLES = new Set(["button", "link", "checkbox", "radio", "switch", "textbox", "combobox", "listbox", "option", "tab", "menuitem", "slider", "spinbutton", "treeitem"]);

/** Every text node, in order, with the element it stands in. */
export function expectedTexts(tree) {
  return tree.elements.flatMap((element) => element.children.filter((child) => child.text !== undefined).map((child) => ({ element, words: child.text })));
}

/**
 * Every word an author wrote for a reader on an element, and what each field
 * holds. What a select holds is its chosen option's words, a text of its own; the
 * value the page keeps for an option, a checkbox or a radio is never shown to a person.
 */
export function expectedAuthoredWords(tree) {
  return tree.elements.flatMap((element) => {
    const written = READER_ATTRIBUTES.map((name) => ({ element, source: name, words: normalizedWords(element.attributes[name]) }));
    const held = (holdsItsOwnKey(element) ? [] : [element.value]).map((value) => ({ element, source: "value", words: normalizedWords(value) }));
    return [...written, ...held].filter((one) => one.words !== "");
  });
}

/** Every control, by the same rule the capture's own coverage check uses (`scripts/page-input-measure/coverage.mjs`). */
export function expectedControls(tree) {
  return tree.elements.filter((element) => {
    const { tag, attributes } = element;
    if (element.visible === false) return false;
    return CONTROL_TAGS.has(tag) || CONTROL_ROLES.has(attributes.role) || attributes.contenteditable === "true" || attributes.tabindex !== undefined || Object.keys(attributes).some((name) => /^on(?:click|change|input|submit|keydown)$/u.test(name));
  });
}

const holdsItsOwnKey = (element) => element.tag === "select" || ["checkbox", "radio"].includes(element.attributes.type?.trim().toLowerCase());

/** Words with every run of spaces as one. */
export const normalizedWords = (words) => String(words ?? "").replace(/\s+/gu, " ").trim();
