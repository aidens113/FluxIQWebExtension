/** An HTML fragment anchor (`id` or `name`) attached to or immediately preceding a `<dt>` term. */
export type DefinitionTermAnchor = {
  readonly element: Element;
  readonly attribute: "id" | "name";
  readonly fragmentId: string;
};

/**
 * Resolves an HTML fragment identifier (`id` or `name`) for a `<dt>` term without `<a href>`:
 * checks `<dt>` itself, its child `<a name>` / `[id]`, and an immediately preceding
 * non-definition anchor sibling (`<a name>` / `[id]`).
 */
export function definitionTermAnchor(dt: Element): DefinitionTermAnchor | undefined {
  if (dt.tagName.toUpperCase() !== "DT") return undefined;

  const own = ownAnchor(dt, true);
  if (own !== undefined) return own;

  for (const child of Array.from(dt.querySelectorAll("a[name], [id]"))) {
    const found = ownAnchor(child, child.tagName.toUpperCase() === "A");
    if (found !== undefined) return found;
  }

  const prev = dt.previousElementSibling;
  if (prev !== null) {
    const prevTag = prev.tagName.toUpperCase();
    if (prevTag !== "DT" && prevTag !== "DD") {
      const found = ownAnchor(prev, prevTag === "A");
      if (found !== undefined) return found;
    }
  }

  return undefined;
}

/**
 * Builds `${baseWithoutHash}#${encodeURIComponent(fragmentId)}` when `element` belongs to
 * a valid http/https document URL (`ownerDocument.location.href` or `baseURI`).
 */
export function definitionTermFragmentUrl(element: Element, fragmentId: string): string | undefined {
  const candidates = [element.ownerDocument?.location?.href, element.baseURI];
  for (const rawBase of candidates) {
    if (!rawBase) continue;
    let parsed: URL;
    try {
      parsed = new URL(rawBase);
    } catch (error) {
      if (error instanceof TypeError) continue;
      throw error;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") continue;
    const baseWithoutHash = parsed.href.split("#")[0]!;
    return `${baseWithoutHash}#${encodeURIComponent(fragmentId)}`;
  }
  return undefined;
}

function ownAnchor(element: Element, allowName: boolean): DefinitionTermAnchor | undefined {
  const id = element.getAttribute("id")?.trim();
  if (id) return { element, attribute: "id", fragmentId: id };
  if (allowName) {
    const name = element.getAttribute("name")?.trim();
    if (name) return { element, attribute: "name", fragmentId: name };
  }
  return undefined;
}
