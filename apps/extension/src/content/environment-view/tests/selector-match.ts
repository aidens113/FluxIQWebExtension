export type SelectorElement = {
  readonly tagName: string;
  readonly id: string;
  readonly parentNode: unknown;
  readonly parentElement: SelectorElement | null;
  readonly children: readonly SelectorElement[];
  readonly classList: { contains(name: string): boolean };
  hasAttribute(name: string): boolean;
  getAttribute(name: string): string | null;
};

export function collectDescendants(roots: readonly SelectorElement[]): SelectorElement[] {
  const out: SelectorElement[] = [];
  const visit = (el: SelectorElement): void => {
    out.push(el);
    for (const child of el.children) visit(child);
  };
  for (const root of roots) visit(root);
  return out;
}

export function querySelectorElements(
  roots: readonly SelectorElement[],
  selector: string,
  scope: SelectorElement | undefined
): SelectorElement[] {
  return collectDescendants(roots).filter((el) => matchesSelector(el, selector, scope));
}

export function matchesSelector(
  el: SelectorElement,
  selector: string,
  scope: SelectorElement | undefined
): boolean {
  return splitTop(selector, ",").some((group) => matchesComplex(el, group.trim(), scope));
}

export function unescapeCssToken(value: string): string {
  return value.replace(/\\(.)/gu, "$1");
}

function matchesComplex(
  el: SelectorElement,
  expr: string,
  scope: SelectorElement | undefined
): boolean {
  const tokens = tokenizeCombinators(expr);
  if (tokens.length === 0) return false;
  let idx = tokens.length - 1;
  if (!matchesCompound(el, tokens[idx]!.part, scope)) return false;
  let current: SelectorElement | null = el;
  while (idx > 0) {
    const comb = tokens[idx]!.combinator;
    idx -= 1;
    const targetPart = tokens[idx]!.part;
    if (comb === ">") {
      if (targetPart === ":scope") return scope !== undefined && current?.parentElement === scope;
      current = current?.parentElement ?? null;
      if (!current || !matchesCompound(current, targetPart, scope)) return false;
    } else {
      let anc: SelectorElement | null = current?.parentElement ?? null;
      while (anc && !matchesCompound(anc, targetPart, scope)) anc = anc.parentElement;
      if (!anc) return false;
      current = anc;
    }
  }
  return true;
}

function matchesCompound(
  el: SelectorElement,
  compound: string,
  scope: SelectorElement | undefined
): boolean {
  if (compound === ":scope") return el === scope;
  for (const p of parseCompoundParts(compound)) {
    if (p.startsWith(":not(") && p.endsWith(")")) {
      if (matchesCompound(el, p.slice(5, -1), scope)) return false;
    } else if (p === ":modal") {
      const modal = (el as SelectorElement & { isModal?: boolean }).isModal === true;
      if (!modal && el.getAttribute("aria-modal") !== "true") return false;
    } else if (p.startsWith(":nth-of-type(") && p.endsWith(")")) {
      const n = Number(p.slice(13, -1));
      const parentChildren = (el.parentNode as { readonly children?: readonly SelectorElement[] } | null)?.children;
      const same = parentChildren?.filter((c) => c.tagName === el.tagName) ?? [el];
      if (same.indexOf(el) + 1 !== n) return false;
    } else if (p.startsWith("#")) {
      if (el.id !== unescapeCssToken(p.slice(1))) return false;
    } else if (p.startsWith(".")) {
      if (!el.classList.contains(unescapeCssToken(p.slice(1)))) return false;
    } else if (p.startsWith("[") && p.endsWith("]")) {
      if (!matchAttribute(el, p.slice(1, -1))) return false;
    } else if (p !== "*") {
      if (el.tagName.toLowerCase() !== p.toLowerCase()) return false;
    }
  }
  return true;
}

function matchAttribute(el: SelectorElement, inner: string): boolean {
  const m = /^([^=\^*~$]+)\s*(?:(\*=|\^=|\$=|~=|=)\s*(?:"([^"]*)"|'([^']*)'|([^\]]*)))?$/u.exec(inner.trim());
  if (!m) return false;
  const name = m[1]!.trim();
  const op = m[2];
  if (!op) return el.hasAttribute(name);
  const actual = el.getAttribute(name);
  if (actual === null) return false;
  const expected = unescapeCssToken(m[3] ?? m[4] ?? m[5] ?? "");
  if (op === "=") return actual === expected;
  if (op === "*=") return actual.includes(expected);
  if (op === "^=") return actual.startsWith(expected);
  if (op === "$=") return actual.endsWith(expected);
  if (op === "~=") return actual.split(/\s+/u).includes(expected);
  return false;
}

function splitTop(input: string, sep: string): string[] {
  const out: string[] = [];
  let quote: string | undefined;
  let depth = 0;
  let start = 0;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i]!;
    if (quote) {
      if (ch === "\\" && i + 1 < input.length) i += 1;
      else if (ch === quote) quote = undefined;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "[" || ch === "(") depth += 1;
    else if (ch === "]" || ch === ")") depth = Math.max(0, depth - 1);
    else if (ch === sep && depth === 0) {
      out.push(input.slice(start, i));
      start = i + 1;
    }
  }
  out.push(input.slice(start));
  return out;
}

function tokenizeCombinators(expr: string): Array<{ combinator: string; part: string }> {
  const tokens: Array<{ combinator: string; part: string }> = [];
  let quote: string | undefined;
  let depth = 0;
  let buf = "";
  let nextComb = "";
  const flush = (): void => {
    const trimmed = buf.trim();
    if (trimmed) tokens.push({ combinator: nextComb, part: trimmed });
    buf = "";
  };
  for (let i = 0; i < expr.length; i += 1) {
    const ch = expr[i]!;
    if (quote) {
      buf += ch;
      if (ch === "\\" && i + 1 < expr.length) {
        buf += expr[i + 1]!;
        i += 1;
      } else if (ch === quote) {
        quote = undefined;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      buf += ch;
      continue;
    }
    if (ch === "[" || ch === "(") {
      depth += 1;
      buf += ch;
      continue;
    }
    if (ch === "]" || ch === ")") {
      depth = Math.max(0, depth - 1);
      buf += ch;
      continue;
    }
    if (depth === 0 && (ch === ">" || /\s/u.test(ch))) {
      flush();
      if (ch === ">") nextComb = ">";
      else if (nextComb === "") nextComb = " ";
      continue;
    }
    buf += ch;
  }
  flush();
  return tokens;
}

function parseCompoundParts(compound: string): string[] {
  const parts: string[] = [];
  let i = 0;
  while (i < compound.length) {
    const ch = compound[i]!;
    if (ch === "[") {
      i = consumeBracket(compound, i, parts);
    } else if (ch === ":") {
      i = consumePseudo(compound, i, parts);
    } else if (ch === "#" || ch === ".") {
      i = consumeIdent(compound, i, parts);
    } else {
      let end = i + 1;
      while (end < compound.length && !".#[:".includes(compound[end]!)) end += 1;
      parts.push(compound.slice(i, end));
      i = end;
    }
  }
  return parts;
}

function consumeBracket(compound: string, start: number, parts: string[]): number {
  let end = start + 1;
  let q: string | undefined;
  while (end < compound.length) {
    const c = compound[end]!;
    if (q) {
      if (c === "\\" && end + 1 < compound.length) end += 2;
      else {
        if (c === q) q = undefined;
        end += 1;
      }
    } else if (c === '"' || c === "'") {
      q = c;
      end += 1;
    } else if (c === "]") {
      end += 1;
      break;
    } else {
      end += 1;
    }
  }
  parts.push(compound.slice(start, end));
  return end;
}

function consumePseudo(compound: string, start: number, parts: string[]): number {
  let end = start + 1;
  while (end < compound.length && /[a-zA-Z0-9_-]/u.test(compound[end]!)) end += 1;
  if (compound[end] === "(") {
    let depth = 1;
    end += 1;
    while (end < compound.length && depth > 0) {
      if (compound[end] === "(") depth += 1;
      else if (compound[end] === ")") depth -= 1;
      end += 1;
    }
  }
  parts.push(compound.slice(start, end));
  return end;
}

function consumeIdent(compound: string, start: number, parts: string[]): number {
  let end = start + 1;
  while (end < compound.length) {
    if (compound[end] === "\\" && end + 1 < compound.length) end += 2;
    else if (/[a-zA-Z0-9_-]/u.test(compound[end]!)) end += 1;
    else break;
  }
  parts.push(compound.slice(start, end));
  return end;
}
