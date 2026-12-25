import type {
  ConceptLexiconEntry,
  ConnectionRule,
  KnowledgeFact,
  KnowledgePack
} from "@fluxiq/contracts/connections";
import { defineKnowledgePack } from "@fluxiq/sdk";
import { webEnvironment } from "../environment";
import { filterRulesByObservabilityGate } from "./observability-gate";
import { WEB_L2_FACTS } from "./web-l2-facts";
import { WEB_L2_LEXICON } from "./web-l2-lexicon";
import { WEB_L2_RULES } from "./web-l2-rules";

export const WEB_L2_PACK_ID = "fluxiq.env-web.l2" as const;
export const WEB_L2_PACK_VERSION = "0.1.0" as const;
export const GLOBAL_MODEL_V1_PACK_ID = "fluxiq.global-model.v1" as const;

export interface BuildWebL2PackInput {
  readonly extraFacts?: readonly KnowledgeFact[];
  readonly extraLexicon?: readonly ConceptLexiconEntry[];
  readonly extraRules?: readonly ConnectionRule[];
  readonly dependsOn?: readonly string[];
  readonly license?: string;
}

/**
 * Builds the official, deeply immutable `l2_environment` KnowledgePack for `webEnvironment`
 * (`environmentId: "web-automation"`), enforcing the Hard Observability Projection Gate
 * before stamping the canonical SHA-256 pack digest via `@fluxiq/sdk`'s `defineKnowledgePack`.
 */
export function buildWebL2Pack(input: BuildWebL2PackInput = {}): KnowledgePack {
  const combinedRules = [...WEB_L2_RULES, ...(input.extraRules ?? [])];
  const gated = filterRulesByObservabilityGate(combinedRules, webEnvironment);
  if (gated.report.rejectedRuleCount > 0) {
    const first = gated.report.rejections[0];
    throw new Error(
      `web_l2_pack.observability_violation:${first?.ruleId ?? "unknown"} ` +
      `(hidden=${first?.hiddenAttributes.join(",") ?? ""}, undeclared=${first?.undeclaredAttributes.join(",") ?? ""}, actions=${first?.undeclaredActions.join(",") ?? ""})`
    );
  }

  return defineKnowledgePack({
    schemaVersion: "1.0.0",
    id: WEB_L2_PACK_ID,
    version: WEB_L2_PACK_VERSION,
    name: "FluxIQ Web Environment L2 Model Pack",
    description:
      "Generalized, site-agnostic L2 knowledge pack for web-automation covering WAI-ARIA/HTML controls, " +
      "cookie/modal overlays, search/filter/pagination, catalog/cart/checkout safety, forms/validation recovery, " +
      "auth detour detection, and table/list extraction.",
    layer: "l2_environment",
    environmentId: webEnvironment.id,
    dependsOn: [...(input.dependsOn ?? [GLOBAL_MODEL_V1_PACK_ID])],
    license: input.license ?? "Apache-2.0 AND CC-BY-4.0",
    facts: [...WEB_L2_FACTS, ...(input.extraFacts ?? [])],
    lexicon: [...WEB_L2_LEXICON, ...(input.extraLexicon ?? [])],
    rules: [...gated.acceptedRules]
  });
}

/** Default static Web L2 pack (before Mind2Web augmentation). */
export const FLUXIQ_WEB_L2_PACK: KnowledgePack = buildWebL2Pack();
