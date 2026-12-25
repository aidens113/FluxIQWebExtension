import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import type { ConnectionRule, TransitionRule } from "@fluxiq/contracts/connections";
import { webEnvironment } from "../environment";
import {
  induceMind2WebContrastiveRules,
  mineMind2WebStructuralDataset,
  type CoreInduceRelationalRuleFn
} from "./mind2web-miner";
import { filterRulesByObservabilityGate } from "./observability-gate";
import type {
  Mind2WebContrastCandidate,
  Mind2WebContrastDataset,
  Mind2WebContrastStep,
  Mind2WebExtractionResult,
  Mind2WebStructuralAction,
  Mind2WebStructuralDataset
} from "./web";

const MIND2WEB_META_URL = "https://huggingface.co/api/datasets/osunlp/Mind2Web";
const MIND2WEB_ROWS_BASE =
  "https://datasets-server.huggingface.co/rows?dataset=osunlp%2FMind2Web&config=default&split=train";
const L2_SOURCE = "dataset:osunlp/Mind2Web@CC-BY-4.0";

const ALLOWED_LICENSES = new Set(["cc-by-4.0", "cc0-1.0", "apache-2.0", "mit"]);
const FORBIDDEN_DATASET_PATTERNS = [/weblinx/iu, /cc-by-nc/iu, /non-commercial/iu, /openrail/iu];

const MIND2WEB_ATTR_TO_WEB_ENV: Readonly<Record<string, string>> = {
  id: "elementId",
  class: "classNames",
  role: "role",
  aria_label: "label",
  "aria-label": "label",
  label: "label",
  href: "href",
  data_testid: "testId",
  "data-testid": "testId",
  name: "name",
  placeholder: "placeholder",
  title: "title",
  value: "value",
  type: "kind",
  alt: "text",
  bounding_box_rect: "bounding_box_rect",
  backend_node_id: "backend_node_id",
  data_pw_testid_buckeye_candidate: "data_pw_testid_buckeye_candidate"
};

export interface FetchMind2WebOptions {
  readonly cachePath: string;
  readonly targetTasks?: number;
  readonly batchSize?: number;
  readonly concurrency?: number;
  readonly forceRefresh?: boolean;
  readonly log?: (line: string) => void;
}

export interface FetchMind2WebContrastsOptions {
  readonly cachePath: string;
  readonly targetTasks?: number;
  readonly batchSize?: number;
  readonly concurrency?: number;
  readonly negsPerStep?: number;
  readonly forceRefresh?: boolean;
  readonly log?: (line: string) => void;
}

export interface ExtractMind2WebOptions {
  readonly contrastDataset?: Mind2WebContrastDataset;
  readonly induceRelationalRule?: CoreInduceRelationalRuleFn;
}

function assertPermissiveLicense(datasetId: string, license: string): void {
  const lowered = license.toLowerCase();
  if (FORBIDDEN_DATASET_PATTERNS.some((pattern) => pattern.test(datasetId) || pattern.test(lowered))) {
    throw new Error(`mind2web_trainer.forbidden_license:${datasetId}:${license}`);
  }
  if (!ALLOWED_LICENSES.has(lowered)) {
    throw new Error(`mind2web_trainer.license_not_allowlisted:${datasetId}:${license}`);
  }
}

async function fetchJsonWithRetry(url: string, attempts = 8): Promise<unknown> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { "user-agent": "fluxiq-web-l2-trainer/0.3" },
        signal: AbortSignal.timeout(60_000)
      });
      if (response.status === 429 || response.status >= 500) {
        const retryAfterRaw = Number(response.headers.get("retry-after") ?? "0");
        const delayMs = Number.isFinite(retryAfterRaw) && retryAfterRaw > 0
          ? Math.min(60_000, retryAfterRaw * 1000)
          : Math.min(45_000, (response.status === 429 ? 4_000 : 1_500) * (2 ** Math.min(attempt - 1, 4)));
        lastError = new Error(`HTTP ${String(response.status)} for ${url}`);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      if (!response.ok) {
        throw new Error(`HTTP ${String(response.status)} for ${url}`);
      }
      return await response.json();
    } catch (error) {
      lastError = error;
      if (attempt < attempts) {
        await new Promise((resolve) => setTimeout(resolve, Math.min(20_000, attempt * 2_000)));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

function parseActionRepr(raw: string): { readonly tag: string; readonly text: string; readonly op: string; readonly value: string } {
  const arrowIndex = raw.lastIndexOf("->");
  const left = arrowIndex >= 0 ? raw.slice(0, arrowIndex).trim() : raw.trim();
  const right = arrowIndex >= 0 ? raw.slice(arrowIndex + 2).trim() : "";
  const tagMatch = /^\[([^\]]+)\]\s*(.*)$/u.exec(left);
  const tag = (tagMatch?.[1] ?? "unknown").trim().toLowerCase();
  const text = (tagMatch?.[2] ?? left).trim();
  const colonIndex = right.indexOf(":");
  const op = (colonIndex >= 0 ? right.slice(0, colonIndex) : right).trim().toUpperCase();
  const value = colonIndex >= 0 ? right.slice(colonIndex + 1).trim() : "";
  return { tag, text, op, value };
}

function parseAttributesObject(rawAttrs: unknown): {
  readonly attributeNames: readonly string[];
  readonly roleAttr?: string;
  readonly inputTypeAttr?: string;
} {
  if (typeof rawAttrs !== "string" || rawAttrs.length === 0) {
    return { attributeNames: [] };
  }
  try {
    const parsed = JSON.parse(rawAttrs) as Record<string, unknown>;
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { attributeNames: [] };
    }
    const names = Object.keys(parsed).sort();
    const roleAttr = typeof parsed.role === "string" ? parsed.role.trim().toLowerCase() : undefined;
    const inputTypeAttr = typeof parsed.type === "string" ? parsed.type.trim().toLowerCase() : undefined;
    return {
      attributeNames: names,
      ...(roleAttr !== undefined && roleAttr.length > 0 ? { roleAttr } : {}),
      ...(inputTypeAttr !== undefined && inputTypeAttr.length > 0 ? { inputTypeAttr } : {})
    };
  } catch (error) {
    if (error instanceof SyntaxError) {
      return { attributeNames: [] };
    }
    throw error;
  }
}

function buildSpreadBatchRequests(totalRows: number, targetTasks: number, batchSize: number): readonly { readonly offset: number; readonly length: number }[] {
  const effectiveTarget = Math.min(targetTasks, totalRows);
  const requests: { readonly offset: number; readonly length: number }[] = [];
  if (effectiveTarget >= totalRows) {
    for (let offset = 0; offset < totalRows; offset += batchSize) {
      requests.push({ offset, length: Math.min(batchSize, totalRows - offset) });
    }
    return requests;
  }
  const numBatches = Math.max(1, Math.ceil(effectiveTarget / batchSize));
  const startSpan = Math.max(0, totalRows - batchSize);
  const seen = new Set<number>();
  let scheduled = 0;
  for (let i = 0; i < numBatches && scheduled < effectiveTarget; i += 1) {
    const offset = numBatches === 1 ? 0 : Math.floor((i * startSpan) / (numBatches - 1));
    if (seen.has(offset)) continue;
    seen.add(offset);
    const length = Math.min(batchSize, effectiveTarget - scheduled);
    requests.push({ offset, length });
    scheduled += length;
  }
  return requests;
}

/**
 * Fetches (or loads cached) compact structural metadata from `osunlp/Mind2Web` (`CC BY 4.0`).
 * Strips `raw_html`, `cleaned_html`, and `neg_candidates` immediately after parsing.
 */
export async function fetchOrLoadMind2WebSample(
  options: FetchMind2WebOptions
): Promise<Mind2WebStructuralDataset> {
  if (!options.forceRefresh && existsSync(options.cachePath)) {
    const cached = JSON.parse(await readFile(options.cachePath, "utf8")) as Mind2WebStructuralDataset;
    assertPermissiveLicense(cached.datasetId, cached.license);
    return cached;
  }

  const targetTasks = options.targetTasks ?? 1009;
  const batchSize = Math.max(1, Math.min(options.batchSize ?? 10, 10));
  const concurrency = Math.max(1, Math.min(options.concurrency ?? 2, 4));
  const partialPath = `${options.cachePath}.partial.json`;
  options.log?.(`Verifying license metadata at ${MIND2WEB_META_URL}`);
  const meta = (await fetchJsonWithRetry(MIND2WEB_META_URL)) as {
    readonly cardData?: { readonly license?: string };
  };
  assertPermissiveLicense("osunlp/Mind2Web", meta.cardData?.license ?? "");

  const probe = (await fetchJsonWithRetry(`${MIND2WEB_ROWS_BASE}&offset=0&length=1`)) as {
    readonly num_rows_total?: number;
  };
  const totalRows = probe.num_rows_total ?? 1009;
  const requests = buildSpreadBatchRequests(totalRows, targetTasks, batchSize);

  const completedOffsetActions = new Map<number, Mind2WebStructuralAction[]>();
  const websites = new Set<string>();
  const domains = new Set<string>();
  let sampledTasks = 0;

  if (!options.forceRefresh && existsSync(partialPath)) {
    try {
      const partial = JSON.parse(await readFile(partialPath, "utf8")) as {
        readonly completedOffsets?: Readonly<Record<string, Mind2WebStructuralAction[]>>;
        readonly sampledTasks?: number;
      };
      for (const [offKey, list] of Object.entries(partial.completedOffsets ?? {})) {
        const offNum = Number(offKey);
        if (!Number.isFinite(offNum)) continue;
        completedOffsetActions.set(offNum, list);
        for (const a of list) {
          websites.add(a.website);
          domains.add(a.domain);
        }
      }
      sampledTasks = partial.sampledTasks ?? 0;
    } catch (error) {
      if (error instanceof SyntaxError || (error as NodeJS.ErrnoException)?.code === "ENOENT") {
        options.log?.(`Ignoring unreadable partial cache (${error instanceof Error ? error.message : String(error)}); starting fresh`);
      } else {
        throw error;
      }
    }
  }

  const pendingIndices = requests
    .map((req, idx) => ({ req, idx }))
    .filter(({ req }) => !completedOffsetActions.has(req.offset));
  let nextPending = 0;
  let completedBatches = completedOffsetActions.size;

  const savePartial = async (): Promise<void> => {
    const obj: Record<string, Mind2WebStructuralAction[]> = {};
    for (const [k, v] of completedOffsetActions.entries()) obj[String(k)] = v;
    await mkdir(path.dirname(partialPath), { recursive: true });
    await writeFile(partialPath, JSON.stringify({ completedOffsets: obj, sampledTasks }), "utf8");
  };

  const runWorker = async (): Promise<void> => {
    for (;;) {
      const ptr = nextPending;
      if (ptr >= pendingIndices.length) return;
      nextPending += 1;
      const { req } = pendingIndices[ptr]!;
      const url = `${MIND2WEB_ROWS_BASE}&offset=${String(req.offset)}&length=${String(req.length)}`;
      const payload = (await fetchJsonWithRetry(url)) as {
        readonly rows?: readonly { readonly row: Record<string, unknown> }[];
      };
      const localActions: Mind2WebStructuralAction[] = [];
      let rowOffset = 0;
      for (const item of payload.rows ?? []) {
        const row = item.row;
        const website = typeof row.website === "string" ? row.website : "unknown";
        const domain = typeof row.domain === "string" ? row.domain : "unknown";
        const subdomain = typeof row.subdomain === "string" ? row.subdomain : "unknown";
        const task = typeof row.confirmed_task === "string" ? row.confirmed_task : "";
        const reprs = Array.isArray(row.action_reprs) ? row.action_reprs : [];
        const rowActions = Array.isArray(row.actions) ? row.actions : [];

        websites.add(website);
        domains.add(domain);
        const taskIndex = req.offset + rowOffset;
        rowOffset += 1;
        sampledTasks += 1;

        const stepCount = Math.max(reprs.length, rowActions.length);
        for (let i = 0; i < stepCount; i += 1) {
          const rawRepr = typeof reprs[i] === "string" ? (reprs[i] as string) : "";
          const parsedRepr = parseActionRepr(rawRepr);
          const rawAct = rowActions[i] as Record<string, unknown> | undefined;
          const rawOpObj = rawAct?.operation as Record<string, unknown> | undefined;
          const op = (typeof rawOpObj?.op === "string" ? rawOpObj.op : parsedRepr.op).toUpperCase();
          const value = typeof rawOpObj?.value === "string" ? rawOpObj.value : parsedRepr.value;
          const pos = Array.isArray(rawAct?.pos_candidates)
            ? (rawAct.pos_candidates[0] as Record<string, unknown> | undefined)
            : undefined;
          const tag = (typeof pos?.tag === "string" ? pos.tag : parsedRepr.tag).toLowerCase();
          const attrInfo = parseAttributesObject(pos?.attributes);

          localActions.push({
            website,
            domain,
            subdomain,
            task,
            taskIndex,
            stepIndex: i,
            op,
            value,
            tag,
            text: parsedRepr.text,
            attributeNames: attrInfo.attributeNames,
            ...(attrInfo.roleAttr !== undefined ? { roleAttr: attrInfo.roleAttr } : {}),
            ...(attrInfo.inputTypeAttr !== undefined ? { inputTypeAttr: attrInfo.inputTypeAttr } : {})
          });
        }
      }
      completedOffsetActions.set(req.offset, localActions);
      completedBatches += 1;
      if (completedBatches === 1 || completedBatches === requests.length || completedBatches % 10 === 0) {
        options.log?.(`Progress: ${String(completedBatches)}/${String(requests.length)} batches (${String(sampledTasks)} tasks, ${String(websites.size)} sites)`);
        await savePartial();
      }
      await new Promise((resolve) => setTimeout(resolve, 450));
    }
  };

  try {
    await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, pendingIndices.length)) }, () => runWorker()));
  } catch (err) {
    await savePartial();
    throw err;
  }
  const actions: Mind2WebStructuralAction[] = [];
  for (const req of requests) {
    const list = completedOffsetActions.get(req.offset);
    if (list) actions.push(...list);
  }

  const dataset: Mind2WebStructuralDataset = {
    datasetId: "osunlp/Mind2Web",
    license: "CC-BY-4.0",
    sourceUrl: MIND2WEB_META_URL,
    fetchedAtIso: new Date().toISOString(),
    totalRowsAvailable: totalRows,
    sampledTasks,
    distinctWebsites: websites.size,
    distinctDomains: domains.size,
    actions
  };

  await mkdir(path.dirname(options.cachePath), { recursive: true });
  await writeFile(options.cachePath, JSON.stringify(dataset, null, 2), "utf8");
  await rm(partialPath, { force: true }).catch((error) => {
    if ((error as NodeJS.ErrnoException)?.code === "ENOENT") return;
    options.log?.(`Failed to remove partial cache: ${error instanceof Error ? error.message : String(error)}`);
  });
  return dataset;
}

function buildCompactContrastCandidate(
  tag: string,
  text: string,
  rawAttrs: unknown
): Mind2WebContrastCandidate {
  let roleAttr: string | undefined;
  let inputTypeAttr: string | undefined;
  let nameAttr: string | undefined;
  let placeholderAttr: string | undefined;
  let titleAttr: string | undefined;
  if (typeof rawAttrs === "string" && rawAttrs.length > 0) {
    try {
      const parsed = JSON.parse(rawAttrs) as Record<string, unknown>;
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        if (typeof parsed.role === "string" && parsed.role.trim().length > 0) roleAttr = parsed.role.trim().toLowerCase();
        if (typeof parsed.type === "string" && parsed.type.trim().length > 0) inputTypeAttr = parsed.type.trim().toLowerCase();
        if (typeof parsed.name === "string" && parsed.name.trim().length > 0) nameAttr = parsed.name.trim();
        if (typeof parsed.placeholder === "string" && parsed.placeholder.trim().length > 0) placeholderAttr = parsed.placeholder.trim();
        if (typeof parsed.title === "string" && parsed.title.trim().length > 0) titleAttr = parsed.title.trim();
      }
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
  }
  const resolvedText = text.trim().length > 0 ? text.trim() : (placeholderAttr ?? titleAttr ?? nameAttr ?? "");
  return {
    tag: tag.trim().toLowerCase(),
    text: resolvedText,
    ...(roleAttr !== undefined ? { roleAttr } : {}),
    ...(inputTypeAttr !== undefined ? { inputTypeAttr } : {}),
    ...(nameAttr !== undefined ? { nameAttr } : {}),
    ...(placeholderAttr !== undefined ? { placeholderAttr } : {}),
    ...(titleAttr !== undefined ? { titleAttr } : {})
  };
}

/**
 * Fetches (or loads cached) compact positive-vs-negative DOM candidate contrasts from
 * `osunlp/Mind2Web` (`CC BY 4.0`). Strips `raw_html` and `cleaned_html` immediately.
 */
export async function fetchOrLoadMind2WebContrasts(
  options: FetchMind2WebContrastsOptions
): Promise<Mind2WebContrastDataset> {
  if (!options.forceRefresh && existsSync(options.cachePath)) {
    const cached = JSON.parse(await readFile(options.cachePath, "utf8")) as Mind2WebContrastDataset;
    assertPermissiveLicense(cached.datasetId, cached.license);
    return cached;
  }

  const targetTasks = options.targetTasks ?? 60;
  const batchSize = Math.max(1, options.batchSize ?? 5);
  const concurrency = Math.max(1, options.concurrency ?? 2);
  const negsPerStep = options.negsPerStep;

  const meta = (await fetchJsonWithRetry(MIND2WEB_META_URL)) as {
    readonly cardData?: { readonly license?: string };
  };
  assertPermissiveLicense("osunlp/Mind2Web", meta.cardData?.license ?? "");

  const probe = (await fetchJsonWithRetry(`${MIND2WEB_ROWS_BASE}&offset=0&length=1`)) as {
    readonly num_rows_total?: number;
  };
  const totalRows = probe.num_rows_total ?? 1009;
  const requests = buildSpreadBatchRequests(totalRows, targetTasks, batchSize);

  const steps: Mind2WebContrastStep[] = [];
  const websites = new Set<string>();
  let sampledTasks = 0;
  let totalNegCandidatesSeen = 0;
  let nextIdx = 0;

  const worker = async (): Promise<void> => {
    for (;;) {
      const ptr = nextIdx;
      if (ptr >= requests.length) return;
      nextIdx += 1;
      const req = requests[ptr]!;
      const url = `${MIND2WEB_ROWS_BASE}&offset=${String(req.offset)}&length=${String(req.length)}`;
      const payload = (await fetchJsonWithRetry(url)) as {
        readonly rows?: readonly { readonly row: Record<string, unknown> }[];
      };
      let rowOffset = 0;
      for (const item of payload.rows ?? []) {
        const row = item.row;
        const website = typeof row.website === "string" ? row.website : "unknown";
        const domain = typeof row.domain === "string" ? row.domain : "unknown";
        const task = typeof row.confirmed_task === "string" ? row.confirmed_task : "";
        const reprs = Array.isArray(row.action_reprs) ? row.action_reprs : [];
        const rowActions = Array.isArray(row.actions) ? row.actions : [];
        const taskIndex = req.offset + rowOffset;
        rowOffset += 1;
        sampledTasks += 1;
        websites.add(website);

        for (let i = 0; i < rowActions.length; i += 1) {
          const rawAct = rowActions[i] as Record<string, unknown> | undefined;
          const rawRepr = typeof reprs[i] === "string" ? (reprs[i] as string) : "";
          const parsedRepr = parseActionRepr(rawRepr);
          const rawOpObj = rawAct?.operation as Record<string, unknown> | undefined;
          const op = (typeof rawOpObj?.op === "string" ? rawOpObj.op : parsedRepr.op).toUpperCase();
          const pos = Array.isArray(rawAct?.pos_candidates)
            ? (rawAct.pos_candidates[0] as Record<string, unknown> | undefined)
            : undefined;
          if (pos === undefined) continue;
          const posTag = typeof pos.tag === "string" ? pos.tag : parsedRepr.tag;
          const positive = buildCompactContrastCandidate(posTag, parsedRepr.text, pos.attributes);

          const rawNegs = Array.isArray(rawAct?.neg_candidates) ? rawAct.neg_candidates : [];
          totalNegCandidatesSeen += rawNegs.length;
          const negatives: Mind2WebContrastCandidate[] = [];
          const seenNegKeys = new Set<string>();
          for (const rawNeg of rawNegs) {
            if (negsPerStep !== undefined && negatives.length >= negsPerStep) break;
            const negRec = rawNeg as Record<string, unknown> | undefined;
            if (negRec === undefined || typeof negRec.tag !== "string") continue;
            const candidate = buildCompactContrastCandidate(negRec.tag, "", negRec.attributes);
            const key = `${candidate.tag}|${candidate.roleAttr ?? ""}|${candidate.inputTypeAttr ?? ""}|${candidate.text}`;
            if (seenNegKeys.has(key)) continue;
            seenNegKeys.add(key);
            negatives.push(candidate);
          }

          if (negatives.length > 0) {
            steps.push({ website, domain, task, taskIndex, stepIndex: i, op, positive, negatives });
          }
        }
      }
      options.log?.(`Contrasts batch ${String(ptr + 1)}/${String(requests.length)} (${String(steps.length)} steps, ${String(totalNegCandidatesSeen)} raw negs)`);
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, requests.length)) }, () => worker()));

  const result: Mind2WebContrastDataset = {
    datasetId: "osunlp/Mind2Web",
    license: "CC-BY-4.0",
    sourceUrl: MIND2WEB_META_URL,
    fetchedAtIso: new Date().toISOString(),
    sampledTasks,
    distinctWebsites: websites.size,
    totalNegCandidatesSeen,
    steps
  };
  await mkdir(path.dirname(options.cachePath), { recursive: true });
  await writeFile(options.cachePath, JSON.stringify(result), "utf8");
  return result;
}

function sortedRecord(map: ReadonlyMap<string, number>): Readonly<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const [key, value] of [...map.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    out[key] = value;
  }
  return out;
}

function buildSyntheticAttrCandidateRule(
  id: string,
  envAttrName: string,
  actionName: string
): TransitionRule {
  return {
    kind: "transition",
    id,
    name: `Mind2Web candidate rule reading ${envAttrName}`,
    layer: "l2_environment",
    evidenceGrade: "observed_fact",
    provenance: {
      supportCount: 2,
      distinctContextCount: 2,
      logicalCounterexampleCount: 0,
      environmentFaultCount: 0,
      specificity: 2,
      recencyMs: 1_000,
      linguisticMatchStrength: 1,
      supportIds: [L2_SOURCE],
      logicalCounterexampleIds: [],
      source: L2_SOURCE
    },
    when: [
      { atom: { predicate: "node_attr", args: [{ kind: "variable", name: "n", valueType: "nodeId" }, { kind: "literal", value: envAttrName }, { kind: "variable", name: "v", valueType: "string" }] } },
      { atom: { predicate: "offers_action", args: [{ kind: "variable", name: "n", valueType: "nodeId" }, { kind: "literal", value: actionName }] } }
    ],
    do: { action: actionName, target: { kind: "variable", name: "n", valueType: "nodeId" } },
    expect: [],
    safety: "reversible",
    enabled: true
  };
}

/**
 * Extracts generalized, site-agnostic L2 facts, lexicon entries, uncapped bigrams/trigrams,
 * task-verb priors, value-slot alignments, cross-site UI phrases, and observability-gated
 * contrastive rules from a Mind2Web (`CC BY 4.0`) structural dataset.
 */
export function extractWebL2KnowledgeFromMind2Web(
  dataset: Mind2WebStructuralDataset,
  options?: ExtractMind2WebOptions
): Mind2WebExtractionResult {
  const mined = mineMind2WebStructuralDataset(dataset);

  // Measure the Hard Observability Projection Gate against EVERY raw Mind2Web DOM attribute observed.
  const rawCandidateRules: ConnectionRule[] = [];
  for (const [rawAttr, count] of [...mined.rawAttrCounts.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (count < 2) continue;
    const envAttr = MIND2WEB_ATTR_TO_WEB_ENV[rawAttr] ?? rawAttr;
    rawCandidateRules.push(
      buildSyntheticAttrCandidateRule(`web.m2w.cand.attr.${rawAttr}`, envAttr, "click")
    );
  }
  const rawGated = filterRulesByObservabilityGate(rawCandidateRules, webEnvironment);

  // Run real Core `induceRelationalRule` when provided (CLI / full tests), or fallback affordances synchronously.
  const induced = induceMind2WebContrastiveRules({
    dataset,
    mined,
    ...(options?.contrastDataset !== undefined ? { contrastDataset: options.contrastDataset } : {}),
    ...(options?.induceRelationalRule !== undefined ? { induceRelationalRule: options.induceRelationalRule } : {}),
    environment: webEnvironment
  });
  const finalAccepted = filterRulesByObservabilityGate(induced.candidateRules, webEnvironment);

  return {
    dataset: {
      datasetId: dataset.datasetId,
      license: dataset.license,
      totalRowsAvailable: dataset.totalRowsAvailable,
      sampledTasks: dataset.sampledTasks,
      sampledActions: dataset.actions.length,
      distinctWebsites: dataset.distinctWebsites,
      distinctDomains: dataset.distinctDomains,
      rescuedActionCount: mined.rescuedActionCount,
      unmappedActionCount: mined.unmappedActionCount,
      opCounts: sortedRecord(mined.opCounts),
      inputTypeCounts: sortedRecord(mined.inputTypeCounts),
      bigramCount: mined.bigramCount,
      trigramCount: mined.trigramCount,
      taskVerbPriorCount: mined.taskVerbPriorCount,
      taskSlotAlignmentCount: mined.taskSlotAlignmentCount,
      crossSitePhraseCount: mined.crossSitePhraseCount,
      rawAttributeCounts: sortedRecord(mined.rawAttrCounts)
    },
    facts: mined.facts,
    lexicon: mined.lexicon,
    acceptedRules: finalAccepted.acceptedRules,
    observabilityGap: finalAccepted.report,
    rawCandidateGap: rawGated.report,
    ilpStats: induced.stats
  };
}
