const HOVER_EVENT_ATTR = /^on(?:mouse|pointer)(?:enter|over)$/u;
const HOVER_RULE_PATTERN = /^(.*?):hover(?![\w-])\s*([>+~]|\s)\s*(.+)$/u;
const BROAD_TRIGGER_TAGS = /^(?:html|body|\*|:root)$/iu;

/** True when `element` declares an inline mouse/pointer hover handler attribute. */
export function hasExplicitHoverHandler(element: Element): boolean {
  for (const attr of element.attributes) {
    if (HOVER_EVENT_ATTR.test(attr.name)) return true;
  }
  return false;
}

/**
 * Finds elements in `doc` that either declare an explicit hover handler or match
 * a same-origin stylesheet `:hover` rule that reveals a currently hidden
 * descendant or following sibling (`display`, `visibility`, or `opacity`).
 * Click-only `aria-haspopup` dropdown/dialog triggers are intentionally excluded.
 */
export function hoverRevealTargets(
  doc: Document,
  candidates: readonly Element[]
): ReadonlySet<Element> {
  const targets = new Set<Element>();
  const candidateSet = new Set(candidates);
  for (const el of candidates) {
    if (hasExplicitHoverHandler(el)) targets.add(el);
  }
  const sheets = (doc as Document & { styleSheets?: StyleSheetList }).styleSheets;
  if (!sheets || typeof getComputedStyle !== "function") return targets;

  const visitRules = (rules: CSSRuleList): void => {
    for (let i = 0; i < rules.length; i += 1) {
      const rule = rules[i];
      if (!rule) continue;
      const cssRule = rule as Partial<CSSStyleRule> & Partial<CSSGroupingRule>;
      if (typeof cssRule.selectorText === "string" && cssRule.style) {
        if (!cssRule.selectorText.includes(":hover")) continue;
        if (!revealsHiddenElement(cssRule.style)) continue;
        collectRuleTriggers(doc, cssRule.selectorText, candidateSet, targets);
        continue;
      }
      if (cssRule.cssRules) visitRules(cssRule.cssRules);
    }
  };

  for (const sheet of Array.from(sheets)) {
    let rules: CSSRuleList;
    try {
      rules = (sheet as CSSStyleSheet).cssRules;
    } catch {
      continue;
    }
    if (rules) visitRules(rules);
  }
  return targets;
}

function revealsHiddenElement(style: CSSStyleDeclaration): boolean {
  const display = style.display?.trim().toLowerCase();
  if (display && display !== "none") return true;
  const visibility = style.visibility?.trim().toLowerCase();
  if (visibility === "visible") return true;
  const opacityRaw = style.opacity?.trim();
  if (opacityRaw) {
    const opacity = Number.parseFloat(opacityRaw);
    if (Number.isFinite(opacity) && opacity > 0) return true;
  }
  return false;
}

function collectRuleTriggers(
  doc: Document,
  selectorText: string,
  candidateSet: ReadonlySet<Element>,
  targets: Set<Element>
): void {
  for (const rawPart of selectorText.split(",")) {
    const part = rawPart.trim();
    const match = HOVER_RULE_PATTERN.exec(part);
    if (!match) continue;
    const triggerSel = match[1]!.trim();
    const combinator = match[2]!.trim();
    const revealedSel = match[3]!.trim();
    if (!triggerSel || !revealedSel || BROAD_TRIGGER_TAGS.test(triggerSel)) continue;

    let matchedTriggers: Element[];
    try {
      matchedTriggers = Array.from(doc.querySelectorAll(triggerSel));
    } catch {
      continue;
    }
    for (const trigger of matchedTriggers) {
      if (!candidateSet.has(trigger) || targets.has(trigger)) continue;
      if (hasHiddenRevealedTarget(trigger, combinator, revealedSel)) {
        targets.add(trigger);
      }
    }
  }
}

function hasHiddenRevealedTarget(trigger: Element, combinator: string, revealedSel: string): boolean {
  if (combinator === "+") {
    const next = trigger.nextElementSibling;
    return next !== null && safeMatches(next, revealedSel) && isCurrentlyHidden(next);
  }
  if (combinator === "~") {
    for (let sib = trigger.nextElementSibling; sib; sib = sib.nextElementSibling) {
      if (safeMatches(sib, revealedSel) && isCurrentlyHidden(sib)) return true;
    }
    return false;
  }
  let descendants: Element[];
  try {
    descendants = Array.from(trigger.querySelectorAll(combinator === ">" ? `:scope > ${revealedSel}` : revealedSel));
  } catch {
    return false;
  }
  return descendants.some(isCurrentlyHidden);
}

function safeMatches(el: Element, selector: string): boolean {
  try {
    return typeof el.matches === "function" && el.matches(selector);
  } catch {
    return false;
  }
}

function isCurrentlyHidden(el: Element): boolean {
  const style = getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") {
    return true;
  }
  const opacity = Number.parseFloat(style.opacity ?? "");
  return Number.isFinite(opacity) && opacity <= 0;
}
