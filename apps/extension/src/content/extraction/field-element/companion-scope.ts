// Resolves `:scope + <sibling>...` chains before querying descendants, because
// `Element.querySelector` searches only descendants and never following siblings.

type CompanionChain = {
  readonly siblingSteps: readonly string[];
  readonly tail: string;
};

/** Parses leading `:scope + <step>...` sibling hops out of a compound selector list entry. */
export function resolveCompanionScope(base: Element, selector: string): { target: Element; rest: string } | "not-companion" | null {
  if (!/^:scope\s*\+/u.test(selector)) return "not-companion";
  let pos = ":scope".length;
  const steps: string[] = [];
  while (pos < selector.length) {
    const rest = selector.slice(pos);
    const plus = /^\s*\+\s*/u.exec(rest);
    if (!plus) break;
    pos += plus[0].length;
    const step = scanSiblingStep(selector, pos);
    if (step === "") return null;
    steps.push(step);
    pos += step.length;
  }
  if (steps.length === 0) return "not-companion";
  let current: Element = base;
  for (const step of steps) {
    const next = current.nextElementSibling;
    if (next === null || !next.matches(step)) return null;
    current = next;
  }
  return { target: current, rest: selector.slice(pos).trim() };
}

/** Splits top-level comma-separated selectors without breaking quoted strings or brackets. */
export function splitSelectorAlternatives(selector: string): string[] {
  if (!selector.includes(",")) return [selector];
  const parts: string[] = [];
  let start = 0;
  let quote: string | undefined;
  let bracketDepth = 0;
  let parenDepth = 0;
  for (let index = 0; index < selector.length; index += 1) {
    const ch = selector[index]!;
    if (quote !== undefined) {
      if (ch === "\\" && index + 1 < selector.length) index += 1;
      else if (ch === quote) quote = undefined;
      continue;
    }
    if (ch === "\"" || ch === "'") {
      quote = ch;
    } else if (ch === "[") {
      bracketDepth += 1;
    } else if (ch === "]") {
      bracketDepth = Math.max(0, bracketDepth - 1);
    } else if (ch === "(") {
      parenDepth += 1;
    } else if (ch === ")") {
      parenDepth = Math.max(0, parenDepth - 1);
    } else if (ch === "," && bracketDepth === 0 && parenDepth === 0) {
      parts.push(selector.slice(start, index).trim());
      start = index + 1;
    }
  }
  parts.push(selector.slice(start).trim());
  return parts.filter(Boolean);
}

/** Whether `condition` is one compound selector with no outer combinator or comma. */
export function isOneCompoundSelector(condition: string): boolean {
  const bare = condition.replace(/"(?:[^"\\]|\\.)*"/gu, "").replace(/\[[^\]]*\]/gu, "").replace(/\([^()]*\)/gu, "");
  return !/[\s>+~,]/u.test(bare);
}

/** Scans one compound selector step up to top-level whitespace or combinator. */
function scanSiblingStep(selector: string, start: number): string {
  let quote: string | undefined;
  let bracketDepth = 0;
  let parenDepth = 0;
  let index = start;
  for (; index < selector.length; index += 1) {
    const ch = selector[index]!;
    if (quote !== undefined) {
      if (ch === "\\" && index + 1 < selector.length) index += 1;
      else if (ch === quote) quote = undefined;
      continue;
    }
    if (ch === "\"" || ch === "'") {
      quote = ch;
    } else if (ch === "[") {
      bracketDepth += 1;
    } else if (ch === "]") {
      bracketDepth = Math.max(0, bracketDepth - 1);
    } else if (ch === "(") {
      parenDepth += 1;
    } else if (ch === ")") {
      parenDepth = Math.max(0, parenDepth - 1);
    } else if (bracketDepth === 0 && parenDepth === 0 && /[\s>+~,]/u.test(ch)) {
      break;
    }
  }
  return selector.slice(start, index);
}

export type { CompanionChain };
