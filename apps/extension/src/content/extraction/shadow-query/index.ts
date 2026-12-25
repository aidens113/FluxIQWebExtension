// Shadow-DOM-aware querying for list extraction (`>>` host-piercing selectors).
//
// Standard `document.querySelectorAll` stops at open shadow boundaries and throws
// on `>>` shadow-piercing chains (`host-a >> host-b >> tbody > tr`). These helpers
// delegate ordinary selectors straight to `querySelectorAll` / `querySelector` with
// zero overhead and walk open `shadowRoot` chains segment by segment when `>>` is
// present.

const DOCUMENT_FRAGMENT_NODE = 11;
const SHADOW_PIERCE_SEPARATOR = /\s*>>\s*/u;

type QueryRoot = Pick<Document, "querySelectorAll"> & Partial<Pick<Document, "querySelector">>;

/** True when `element` resides inside a ShadowRoot rather than the light document. */
export function isInsideShadowRoot(element: Element): boolean {
  const root: Node | null = typeof element.getRootNode === "function"
    ? element.getRootNode()
    : walkRootNode(element);
  return root !== null && typeof root === "object" && "host" in root && root.nodeType === DOCUMENT_FRAGMENT_NODE;
}

/** Queries every element matching `selector`, piercing open `shadowRoot` chains written with `>>`. */
export function querySelectorAllDeep(selector: string, root: QueryRoot = document): Element[] {
  if (!selector.includes(">>")) return Array.from(root.querySelectorAll(selector));
  const segments = selector.split(SHADOW_PIERCE_SEPARATOR);
  if (segments.length < 2 || segments.some((segment) => segment.length === 0)) return [];

  let roots: QueryRoot[] = [root];
  for (let index = 0; index < segments.length - 1; index += 1) {
    const hostSelector = segments[index]!;
    const nextRoots: QueryRoot[] = [];
    const seenRoots = new Set<QueryRoot>();
    for (const current of roots) {
      for (const host of Array.from(current.querySelectorAll(hostSelector))) {
        const shadow = host.shadowRoot;
        if (shadow && !seenRoots.has(shadow)) {
          seenRoots.add(shadow);
          nextRoots.push(shadow);
        }
      }
    }
    if (nextRoots.length === 0) return [];
    roots = nextRoots;
  }

  const targetSelector = segments[segments.length - 1]!;
  const matched: Element[] = [];
  const seen = new Set<Element>();
  for (const current of roots) {
    for (const element of Array.from(current.querySelectorAll(targetSelector))) {
      if (seen.has(element)) continue;
      seen.add(element);
      matched.push(element);
    }
  }
  return matched;
}

/** Queries the first element matching `selector`, piercing open `shadowRoot` chains written with `>>`. */
export function querySelectorDeep(selector: string, root: QueryRoot = document): Element | null {
  if (!selector.includes(">>")) {
    return typeof root.querySelector === "function"
      ? root.querySelector(selector)
      : root.querySelectorAll(selector)[0] ?? null;
  }
  return querySelectorAllDeep(selector, root)[0] ?? null;
}

function walkRootNode(node: Node): Node {
  let current: Node = node;
  while (current.parentNode) current = current.parentNode;
  return current;
}
