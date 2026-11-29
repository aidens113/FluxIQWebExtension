import { hierarchyDom } from "../../hierarchy/tests/dom";

type CapturedListFixture = {
  dom: ReturnType<typeof hierarchyDom>;
  element(tag: string, attributes?: Record<string, string>, parent?: Element): Element;
  text(value: string, parent: Element): ReturnType<ReturnType<typeof hierarchyDom>["text"]>;
  restore(): void;
};

/** Unit-only DOM facade with deterministic selectors and mutation observers; no browser opens. */
export function capturedListFixture(): CapturedListFixture {
  const dom = hierarchyDom();
  const saved = new Map<string, unknown>();
  const globals = globalThis as Record<string, unknown>;
  for (const key of ["document", "Node", "HTMLInputElement", "HTMLTextAreaElement", "HTMLSelectElement"]) saved.set(key, globals[key]);
  const matches = (element: Element, selector: string): boolean => selector === "*" || selector === ":scope" || selector.startsWith(".") && (element.getAttribute("class") ?? "").split(/\s+/u).includes(selector.slice(1)) || /^[a-z]+$/iu.test(selector) && element.tagName.toLowerCase() === selector.toLowerCase();
  const descendants = (node: Node): Element[] => {
    const result: Element[] = [], pending = [...node.childNodes].reverse();
    for (let next = pending.pop(); next; next = pending.pop()) {
      if (next.nodeType === 1) result.push(next as Element);
      pending.push(...Array.from(next.childNodes).reverse());
    }
    return result;
  };
  const enhance = (element: Element): Element => {
    Object.defineProperties(element, {
      nextElementSibling: { get: () => {
      const siblings = element.parentElement?.children;
      return siblings ? siblings[Array.from(siblings).indexOf(element) + 1] ?? null : null;
    } },
      previousElementSibling: { get: () => {
      const siblings = element.parentElement?.children;
      return siblings ? siblings[Array.from(siblings).indexOf(element) - 1] ?? null : null;
    } }
    });
    Object.assign(element, {
      querySelectorAll: (selector: string) => descendants(element).filter((candidate) => matches(candidate, selector)),
      querySelector: (selector: string) => descendants(element).find((candidate) => matches(candidate, selector)) ?? null,
      matches: (selector: string) => matches(element, selector),
      hasAttribute: (name: string) => element.getAttribute(name) !== null,
      contains: (candidate: Node | null) => {
      for (let current = candidate; current; current = current.parentNode) if (current === element) return true;
      return false;
    },
      closest: (selector: string) => {
      for (let current: Element | null = element; current; current = current.parentElement) if (matches(current, selector)) return current;
      return null;
    },
      checkVisibility: () => {
      for (let current: Element | null = element; current; current = current.parentElement) if (current.getAttribute("hidden") !== null) return false;
      return true;
    }
    });
    return element;
  };
  const element = (tag: string, attributes: Record<string, string> = {}, parent?: Element): Element => enhance(dom.root(dom.element(tag, attributes, parent as unknown as Parameters<typeof dom.element>[2])));
  enhance(dom.root(dom.document.body));
  enhance(dom.root(dom.document.documentElement));
  Object.assign(dom.document, { readyState: "complete", querySelectorAll: (selector: string) => descendants(dom.document as unknown as Node).filter((candidate) => matches(candidate, selector)), querySelector: () => null });
  Object.assign(dom.document.defaultView, { getComputedStyle: () => ({ display: "block", visibility: "visible", getPropertyValue: () => "" }) });
  globals.document = dom.document;
  globals.Node = { ELEMENT_NODE: 1, TEXT_NODE: 3, DOCUMENT_NODE: 9, DOCUMENT_FRAGMENT_NODE: 11 };
  globals.HTMLInputElement = class {};
  globals.HTMLTextAreaElement = class {};
  globals.HTMLSelectElement = class {};
  return { dom, element, text: (value: string, parent: Element) => dom.text(value, parent as unknown as Parameters<typeof dom.text>[1]), restore: () => { for (const [key, value] of saved) if (value === undefined) delete globals[key]; else globals[key] = value; } };
}
