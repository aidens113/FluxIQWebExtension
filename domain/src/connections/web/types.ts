import type {
  ConceptLexiconEntry,
  ConnectionRule,
  KnowledgeFact
} from "@fluxiq/contracts/connections";

/** Single structural action record extracted from a permissive Mind2Web (CC BY 4.0) task. */
export interface Mind2WebStructuralAction {
  readonly website: string;
  readonly domain: string;
  readonly subdomain: string;
  readonly task: string;
  readonly taskIndex?: number;
  readonly stepIndex?: number;
  readonly op: string;
  readonly value: string;
  readonly tag: string;
  readonly text: string;
  readonly attributeNames: readonly string[];
  readonly roleAttr?: string;
  readonly inputTypeAttr?: string;
}

/** Compact exposed candidate snapshot for contrastive positive-vs-negative rule induction. */
export interface Mind2WebContrastCandidate {
  readonly tag: string;
  readonly text: string;
  readonly roleAttr?: string;
  readonly inputTypeAttr?: string;
  readonly nameAttr?: string;
  readonly placeholderAttr?: string;
  readonly titleAttr?: string;
}

/** One step's positive candidate paired with hard negative DOM candidates (raw HTML stripped). */
export interface Mind2WebContrastStep {
  readonly website: string;
  readonly domain: string;
  readonly task: string;
  readonly taskIndex: number;
  readonly stepIndex: number;
  readonly op: string;
  readonly positive: Mind2WebContrastCandidate;
  readonly negatives: readonly Mind2WebContrastCandidate[];
}

/** Cached compact contrastive candidate dataset from `osunlp/Mind2Web` (`CC-BY-4.0`). */
export interface Mind2WebContrastDataset {
  readonly datasetId: "osunlp/Mind2Web";
  readonly license: "CC-BY-4.0";
  readonly sourceUrl: string;
  readonly fetchedAtIso: string;
  readonly sampledTasks: number;
  readonly distinctWebsites: number;
  readonly totalNegCandidatesSeen: number;
  readonly steps: readonly Mind2WebContrastStep[];
}

/** Telemetry for Core `induceRelationalRule` runs during Mind2Web contrastive mining. */
export interface Mind2WebContrastiveRuleStats {
  readonly candidateGroupsTested: number;
  readonly rulesInduced: number;
  readonly rulesRejectedNoSeparation: number;
  readonly rulesDeduplicated: number;
  readonly realNegCandidateStepsUsed: number;
  readonly crossActionContrastGroupsUsed: number;
  readonly usedCoreRelationalIlp: boolean;
}

/** Compact cached structural sample from `osunlp/Mind2Web` (raw HTML stripped). */
export interface Mind2WebStructuralDataset {
  readonly datasetId: "osunlp/Mind2Web";
  readonly license: "CC-BY-4.0";
  readonly sourceUrl: string;
  readonly fetchedAtIso: string;
  readonly totalRowsAvailable: number;
  readonly sampledTasks: number;
  readonly distinctWebsites: number;
  readonly distinctDomains: number;
  readonly actions: readonly Mind2WebStructuralAction[];
}

/** Hard Observability Projection Gate rejection detail for one induced rule. */
export interface ObservabilityRuleRejection {
  readonly ruleId: string;
  readonly hiddenAttributes: readonly string[];
  readonly undeclaredAttributes: readonly string[];
  readonly undeclaredActions: readonly string[];
  readonly secretPatternAttributes: readonly string[];
}

/** Summary report emitted by the Hard Observability Projection Gate. */
export interface ObservabilityGapReport {
  readonly environmentId: string;
  readonly candidateRulesChecked: number;
  readonly acceptedRuleCount: number;
  readonly rejectedRuleCount: number;
  readonly hiddenAttributeCounts: Readonly<Record<string, number>>;
  readonly undeclaredAttributeCounts: Readonly<Record<string, number>>;
  readonly undeclaredActionCounts: Readonly<Record<string, number>>;
  readonly rejections: readonly ObservabilityRuleRejection[];
}

/** Output of extracting generalized, site-agnostic L2 knowledge from Mind2Web. */
export interface Mind2WebExtractionResult {
  readonly dataset: {
    readonly datasetId: "osunlp/Mind2Web";
    readonly license: "CC-BY-4.0";
    readonly totalRowsAvailable: number;
    readonly sampledTasks: number;
    readonly sampledActions: number;
    readonly distinctWebsites: number;
    readonly distinctDomains: number;
    readonly rescuedActionCount: number;
    readonly unmappedActionCount: number;
    readonly opCounts: Readonly<Record<string, number>>;
    readonly inputTypeCounts: Readonly<Record<string, number>>;
    readonly bigramCount: number;
    readonly trigramCount: number;
    readonly taskVerbPriorCount: number;
    readonly taskSlotAlignmentCount: number;
    readonly crossSitePhraseCount: number;
    readonly rawAttributeCounts: Readonly<Record<string, number>>;
  };
  readonly facts: readonly KnowledgeFact[];
  readonly lexicon: readonly ConceptLexiconEntry[];
  readonly acceptedRules: readonly ConnectionRule[];
  readonly observabilityGap: ObservabilityGapReport;
  readonly rawCandidateGap: ObservabilityGapReport;
  readonly ilpStats?: Mind2WebContrastiveRuleStats;
}

/** Benchmark latency metrics in milliseconds for layered `.fxkm` lookups. */
export interface FxkmLookupBenchmark {
  readonly queryName: string;
  readonly iterations: number;
  readonly avgMs: number;
  readonly p50Ms: number;
  readonly p95Ms: number;
  readonly maxMs: number;
  readonly sampleHits: number;
}
