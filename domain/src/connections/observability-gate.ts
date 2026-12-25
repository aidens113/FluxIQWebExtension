import type {
  ConnectionRule,
  FactAtom
} from "@fluxiq/contracts/connections";
import { isAttributeExposedToReasoner } from "@fluxiq/contracts/environment-nodes";
import type { Environment } from "@fluxiq/contracts/environment-nodes";
import type {
  ObservabilityGapReport,
  ObservabilityRuleRejection
} from "./web-l2-types";

const SECRET_ATTRIBUTE_PATTERN =
  /(?:^|_)(?:password|passwd|secret|token|api_?key|cvv|cvc|pin|ssn|otp|card_?number|credit_?card)(?:$|_)/iu;

interface RuleRefs {
  readonly attributes: Set<string>;
  readonly actions: Set<string>;
}

function collectAtomRefs(atom: FactAtom, refs: RuleRefs): void {
  if (atom.predicate === "node_attr" || atom.predicate === "attr_changed") {
    const attrArg = atom.args[1];
    if (attrArg?.kind === "literal" && typeof attrArg.value === "string") {
      refs.attributes.add(attrArg.value);
    }
  } else if (atom.predicate === "offers_action") {
    const actionArg = atom.args[1];
    if (actionArg?.kind === "literal" && typeof actionArg.value === "string") {
      refs.actions.add(actionArg.value);
    }
  }
}

function extractRuleRefs(rule: ConnectionRule): RuleRefs {
  const refs: RuleRefs = { attributes: new Set<string>(), actions: new Set<string>() };
  for (const clause of rule.when) {
    collectAtomRefs(clause.atom, refs);
  }
  if (rule.kind === "fact") {
    collectAtomRefs(rule.assert, refs);
  } else if (rule.kind === "transition") {
    refs.actions.add(rule.do.action);
    for (const expectation of rule.expect) {
      if (expectation.kind === "fact") {
        collectAtomRefs(expectation.atom, refs);
      } else if (expectation.kind === "node_added" && expectation.nodePattern !== undefined) {
        collectAtomRefs(expectation.nodePattern, refs);
      } else if (expectation.kind === "attr_changed") {
        refs.attributes.add(expectation.attribute);
      }
    }
  } else {
    collectAtomRefs(rule.goal, refs);
    for (const clause of rule.verify) {
      collectAtomRefs(clause.atom, refs);
    }
    for (const step of rule.steps) {
      if (step.kind === "subgoal") {
        collectAtomRefs(step.goal, refs);
      } else {
        refs.actions.add(step.action.action);
      }
    }
  }
  return refs;
}

function incrementCount(map: Map<string, number>, key: string): void {
  map.set(key, (map.get(key) ?? 0) + 1);
}

function sortedRecord(map: ReadonlyMap<string, number>): Readonly<Record<string, number>> {
  const entries = [...map.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const out: Record<string, number> = {};
  for (const [key, value] of entries) {
    out[key] = value;
  }
  return out;
}

/**
 * Hard Observability Projection Gate: rejects any rule referencing undeclared,
 * hidden (`showToModel: false`), or secret-pattern attributes, or undeclared actions
 * on the target `Environment`, returning both accepted rules and a structured gap report.
 */
export function filterRulesByObservabilityGate(
  rules: readonly ConnectionRule[],
  environment: Environment
): {
  readonly acceptedRules: readonly ConnectionRule[];
  readonly report: ObservabilityGapReport;
} {
  const acceptedRules: ConnectionRule[] = [];
  const rejections: ObservabilityRuleRejection[] = [];
  const hiddenCounts = new Map<string, number>();
  const undeclaredAttrCounts = new Map<string, number>();
  const undeclaredActionCounts = new Map<string, number>();

  for (const rule of rules) {
    const refs = extractRuleRefs(rule);
    const hiddenAttributes: string[] = [];
    const undeclaredAttributes: string[] = [];
    const undeclaredActions: string[] = [];
    const secretPatternAttributes: string[] = [];

    for (const attribute of [...refs.attributes].sort()) {
      if (SECRET_ATTRIBUTE_PATTERN.test(attribute)) {
        secretPatternAttributes.push(attribute);
      }
      const declaration = Object.hasOwn(environment.attributes, attribute)
        ? environment.attributes[attribute]
        : undefined;
      if (declaration === undefined) {
        undeclaredAttributes.push(attribute);
        incrementCount(undeclaredAttrCounts, attribute);
      } else if (declaration.showToModel === false || !isAttributeExposedToReasoner(declaration)) {
        hiddenAttributes.push(attribute);
        incrementCount(hiddenCounts, attribute);
      }
    }

    for (const action of [...refs.actions].sort()) {
      if (!Object.hasOwn(environment.actions, action)) {
        undeclaredActions.push(action);
        incrementCount(undeclaredActionCounts, action);
      }
    }

    const rejected =
      hiddenAttributes.length > 0 ||
      undeclaredAttributes.length > 0 ||
      undeclaredActions.length > 0 ||
      secretPatternAttributes.length > 0;

    if (rejected) {
      rejections.push({
        ruleId: rule.id,
        hiddenAttributes,
        undeclaredAttributes,
        undeclaredActions,
        secretPatternAttributes
      });
    } else {
      acceptedRules.push(rule);
    }
  }

  return {
    acceptedRules,
    report: {
      environmentId: environment.id,
      candidateRulesChecked: rules.length,
      acceptedRuleCount: acceptedRules.length,
      rejectedRuleCount: rejections.length,
      hiddenAttributeCounts: sortedRecord(hiddenCounts),
      undeclaredAttributeCounts: sortedRecord(undeclaredAttrCounts),
      undeclaredActionCounts: sortedRecord(undeclaredActionCounts),
      rejections
    }
  };
}
