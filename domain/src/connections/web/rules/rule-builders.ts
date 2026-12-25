import type {
  ActionSafetyLevel,
  ConditionClause,
  FactAtom,
  FactRule,
  FactTerm,
  MethodRule,
  TransitionRule
} from "@fluxiq/contracts/connections";

const L2_SOURCE = "fluxiq.env-web.l2";

export function lit(value: string | number | boolean | null): FactTerm {
  return { kind: "literal", value };
}

export function v(name: string, valueType?: string): FactTerm {
  return valueType !== undefined ? { kind: "variable", name, valueType } : { kind: "variable", name };
}

export function atom(predicate: string, ...args: FactTerm[]): FactAtom {
  return { predicate, args };
}

export function when(factAtom: FactAtom, expectedTruth?: "true" | "false" | "unknown"): ConditionClause {
  return expectedTruth !== undefined ? { atom: factAtom, expectedTruth } : { atom: factAtom };
}

function provenance(supportCount: number, specificity: number, distinctContextCount = 12) {
  return {
    supportCount,
    distinctContextCount,
    logicalCounterexampleCount: 0,
    environmentFaultCount: 0,
    specificity,
    recencyMs: 1_000,
    linguisticMatchStrength: 1,
    supportIds: [L2_SOURCE],
    logicalCounterexampleIds: [],
    source: L2_SOURCE
  };
}

export function factRule(
  id: string,
  name: string,
  stratum: number,
  clauses: readonly ConditionClause[],
  assertAtom: FactAtom
): FactRule {
  return {
    kind: "fact",
    id,
    name,
    stratum,
    layer: "l2_environment",
    evidenceGrade: "validated",
    provenance: provenance(8, clauses.length),
    when: [...clauses],
    assert: assertAtom,
    enabled: true
  };
}

export function transitionRule(
  id: string,
  name: string,
  clauses: readonly ConditionClause[],
  action: string,
  target: FactTerm | undefined,
  safety: ActionSafetyLevel,
  options: {
    readonly params?: Readonly<Record<string, FactTerm>>;
    readonly supportCount?: number;
    readonly specificity?: number;
    readonly description?: string;
  } = {}
): TransitionRule {
  return {
    kind: "transition",
    id,
    name,
    ...(options.description !== undefined ? { description: options.description } : {}),
    layer: "l2_environment",
    evidenceGrade: "validated",
    provenance: provenance(options.supportCount ?? 10, options.specificity ?? clauses.length),
    when: [...clauses],
    do: {
      action,
      ...(target !== undefined ? { target } : {}),
      ...(options.params !== undefined ? { params: { ...options.params } } : {})
    },
    expect: [],
    safety,
    enabled: true
  };
}

export function methodRule(
  id: string,
  name: string,
  goal: FactAtom,
  clauses: readonly ConditionClause[],
  steps: MethodRule["steps"],
  verify: readonly ConditionClause[]
): MethodRule {
  return {
    kind: "method",
    id,
    name,
    layer: "l2_environment",
    evidenceGrade: "validated",
    provenance: provenance(6, clauses.length),
    goal,
    when: [...clauses],
    steps: [...steps],
    verify: [...verify],
    lineage: {
      derivedFromRules: [],
      derivedFromObservationIds: []
    },
    enabled: true
  };
}

export const NOT_BLOCKED_BY_OVERLAY = when(atom("view_overlay_active", v("overlayKind", "string")), "unknown");
export const NOT_UNAVAILABLE = (node: FactTerm) => when(atom("control_unavailable", node), "unknown");
export const NOT_AUTH_BLOCKED = when(atom("web_auth_gate_active", lit(true)), "unknown");
export const NOT_LOADING = when(atom("web_view_loading", lit(true)), "unknown");
export const NOT_VARIANT_PENDING = when(atom("web_variant_pending", lit(true)), "unknown");
