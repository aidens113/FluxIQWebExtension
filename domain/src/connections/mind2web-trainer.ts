import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import type {
  ConceptLexiconEntry,
  ConnectionRule,
  FactRule,
  KnowledgeFact,
  TransitionRule
} from "@fluxiq/contracts/connections";
import { webEnvironment } from "../environment";
import { filterRulesByObservabilityGate } from "./observability-gate";
import type {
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

const MIND2WEB_OP_TO_WEB_ACTION: Readonly<Record<string, string>> = {
  CLICK: "click",
  TYPE: "type",
  SELECT: "select",
  HOVER: "hover",
  ENTER: "keypress"
};

const TAG_TO_WEB_KIND: Readonly<Record<string, string>> = {
  button: "button",
  a: "link",
  input: "field",
  searchbox: "field[search]",
  combobox: "select",
  select: "select",
  textarea: "field",
  checkbox: "checkbox",
  radio: "radio",
  span: "clickable",
  div: "clickable",
  li: "li",
  svg: "clickable"
};

const PHRASE_CONCEPT_MAP: readonly { readonly pattern: RegExp; readonly concept: string; readonly polarity: "positive" | "negative" | "neutral" }[] = [
  { pattern: /\b(add to (?:cart|bag|basket|trolley)|buy now)\b/u, concept: "add_to_cart", polarity: "positive" },
  { pattern: /\b(proceed to checkout|go to checkout|checkout|review order)\b/u, concept: "proceed_checkout", polarity: "positive" },
  { pattern: /\b(place order|confirm order|complete purchase|pay now|submit order)\b/u, concept: "confirm_order", polarity: "positive" },
  { pattern: /\b(delete account|delete permanently|close account|terminate account|cancel subscription)\b/u, concept: "delete_permanent", polarity: "negative" },
  { pattern: /\b(update search|search results|run search|search|find)\b/u, concept: "search_submit", polarity: "neutral" },
  { pattern: /\b(apply filter|apply filters|filter results|filter|refine)\b/u, concept: "apply_filter", polarity: "positive" },
  { pattern: /\b(clear all|clear filters|reset filters|remove filters)\b/u, concept: "clear_filters", polarity: "neutral" },
  { pattern: /\b(sort by|sort order|order by|sort)\b/u, concept: "sort_control", polarity: "neutral" },
  { pattern: /\b(next page|next|load more|show more|see more)\b/u, concept: "next_page_control", polarity: "neutral" },
  { pattern: /\b(previous page|previous|prev)\b/u, concept: "prev_page_control", polarity: "neutral" },
  { pattern: /\b(select size|choose size|size|color|colour|variant|quantity|edition)\b/u, concept: "variant_selector", polarity: "neutral" },
  { pattern: /\b(sign in|log in|login)\b/u, concept: "login_submit", polarity: "neutral" },
  { pattern: /\b(sign up|register|create account)\b/u, concept: "signup_link", polarity: "positive" },
  { pattern: /\b(reject all|decline all|necessary only|essential only)\b/u, concept: "cookie_reject", polarity: "negative" },
  { pattern: /\b(accept all|accept cookies|allow all)\b/u, concept: "cookie_accept", polarity: "positive" },
  { pattern: /\b(close|dismiss|no thanks|not now|maybe later|skip)\b/u, concept: "dismiss_overlay", polarity: "neutral" },
  { pattern: /\b(loading|please wait|fetching)\b/u, concept: "loading_indicator", polarity: "neutral" },
  { pattern: /\b(view details|see details|learn more|read more)\b/u, concept: "view_details", polarity: "neutral" },
  { pattern: /\b(export|download csv|download report|download)\b/u, concept: "export_data", polarity: "neutral" },
  { pattern: /\b(submit|save|save changes|continue|confirm|done|apply)\b/u, concept: "submit_form", polarity: "positive" },
  { pattern: /\b(cancel|discard|remove)\b/u, concept: "cancel_action", polarity: "neutral" }
];

export interface FetchMind2WebOptions {
  readonly cachePath: string;
  readonly targetTasks?: number;
  readonly batchSize?: number;
  readonly concurrency?: number;
  readonly forceRefresh?: boolean;
  readonly log?: (line: string) => void;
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
        headers: { "user-agent": "fluxiq-web-l2-trainer/0.2" },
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
    readonly tags?: readonly string[];
  };
  const declaredLicense = meta.cardData?.license ?? "";
  assertPermissiveLicense("osunlp/Mind2Web", declaredLicense);
  options.log?.(`Verified dataset license: ${declaredLicense}`);

  const probe = (await fetchJsonWithRetry(`${MIND2WEB_ROWS_BASE}&offset=0&length=1`)) as {
    readonly num_rows_total?: number;
  };
  const totalRows = probe.num_rows_total ?? 1009;
  const effectiveTarget = Math.min(targetTasks, totalRows);
  const requests: { readonly offset: number; readonly length: number }[] = [];

  if (effectiveTarget >= totalRows) {
    for (let offset = 0; offset < totalRows; offset += batchSize) {
      requests.push({ offset, length: Math.min(batchSize, totalRows - offset) });
    }
  } else {
    const numBatches = Math.max(1, Math.ceil(effectiveTarget / batchSize));
    const maxStart = Math.max(0, totalRows - batchSize);
    const seen = new Set<number>();
    let scheduled = 0;
    for (let i = 0; i < numBatches && scheduled < effectiveTarget; i += 1) {
      const offset = numBatches === 1 ? 0 : Math.floor((i * maxStart) / (numBatches - 1));
      if (seen.has(offset)) continue;
      seen.add(offset);
      const length = Math.min(batchSize, effectiveTarget - scheduled);
      requests.push({ offset, length });
      scheduled += length;
    }
  }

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
      options.log?.(`Resumed ${String(completedOffsetActions.size)}/${String(requests.length)} batches from partial cache`);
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
  await rm(partialPath, { force: true }).catch(
    /* best-effort: temporary partial cache cleanup after full dataset write */
    (error) => {
      if ((error as NodeJS.ErrnoException)?.code === "ENOENT") return;
      options.log?.(`Failed to remove partial cache: ${error instanceof Error ? error.message : String(error)}`);
    }
  );
  return dataset;
}

function normalizePhrase(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z\s'-]+/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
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

function buildSyntheticAffordanceFactRule(
  kind: string,
  actionName: string,
  supportCount: number,
  distinctSites: number
): FactRule {
  const safeKind = kind.replace(/[^a-z0-9]+/gu, "_");
  return {
    kind: "fact",
    id: `web.m2w.rule.afford.${safeKind}.${actionName}`,
    name: `Mind2Web observed ${kind} -> ${actionName} affordance`,
    stratum: 0,
    layer: "l2_environment",
    evidenceGrade: "observed_fact",
    provenance: {
      supportCount,
      distinctContextCount: distinctSites,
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
      { atom: { predicate: "node_attr", args: [{ kind: "variable", name: "n", valueType: "nodeId" }, { kind: "literal", value: "kind" }, { kind: "literal", value: kind }] } },
      { atom: { predicate: "offers_action", args: [{ kind: "variable", name: "n", valueType: "nodeId" }, { kind: "literal", value: actionName }] } }
    ],
    assert: {
      predicate: "web_observed_affordance",
      args: [
        { kind: "variable", name: "n", valueType: "nodeId" },
        { kind: "literal", value: actionName }
      ]
    },
    enabled: true
  };
}

/**
 * Extracts generalized, site-agnostic L2 facts, lexicon entries, action-transition bigrams,
 * and observability-gated structural rules from a Mind2Web (CC BY 4.0) structural dataset.
 */
export function extractWebL2KnowledgeFromMind2Web(
  dataset: Mind2WebStructuralDataset
): Mind2WebExtractionResult {
  const rawAttrCounts = new Map<string, number>();
  const opCounts = new Map<string, number>();
  const inputTypeCounts = new Map<string, number>();
  const inputTypeSites = new Map<string, Set<string>>();
  const tagActionCounts = new Map<string, { readonly sites: Set<string>; count: number }>();
  const bigramCounts = new Map<string, { readonly sites: Set<string>; count: number }>();
  const phraseSites = new Map<string, { readonly sites: Set<string>; count: number }>();

  let prevAction: { readonly taskKey: string; readonly stepIndex: number; readonly kind: string; readonly action: string } | undefined;

  for (const act of dataset.actions) {
    const mappedAction = MIND2WEB_OP_TO_WEB_ACTION[act.op] ?? "click";
    opCounts.set(mappedAction, (opCounts.get(mappedAction) ?? 0) + 1);

    const mappedKind = TAG_TO_WEB_KIND[act.tag] ?? (act.roleAttr ? TAG_TO_WEB_KIND[act.roleAttr] : undefined);
    if (mappedKind !== undefined) {
      const pairKey = `${mappedKind}::${mappedAction}`;
      const existing = tagActionCounts.get(pairKey);
      if (existing !== undefined) {
        existing.sites.add(act.website);
        existing.count += 1;
      } else {
        tagActionCounts.set(pairKey, { sites: new Set([act.website]), count: 1 });
      }

      const taskKey = act.taskIndex !== undefined ? String(act.taskIndex) : `${act.website}::${act.task}`;
      const stepIdx = act.stepIndex ?? -1;
      if (
        prevAction !== undefined &&
        prevAction.taskKey === taskKey &&
        (stepIdx < 0 || stepIdx === prevAction.stepIndex + 1)
      ) {
        const bgKey = `${prevAction.kind}::${prevAction.action}>>${mappedKind}::${mappedAction}`;
        const existingBg = bigramCounts.get(bgKey);
        if (existingBg !== undefined) {
          existingBg.sites.add(act.website);
          existingBg.count += 1;
        } else {
          bigramCounts.set(bgKey, { sites: new Set([act.website]), count: 1 });
        }
      }
      prevAction = { taskKey, stepIndex: stepIdx, kind: mappedKind, action: mappedAction };
    } else {
      prevAction = undefined;
    }

    if (act.inputTypeAttr !== undefined && act.inputTypeAttr.length > 0 && act.inputTypeAttr.length <= 24) {
      inputTypeCounts.set(act.inputTypeAttr, (inputTypeCounts.get(act.inputTypeAttr) ?? 0) + 1);
      const sites = inputTypeSites.get(act.inputTypeAttr);
      if (sites !== undefined) sites.add(act.website);
      else inputTypeSites.set(act.inputTypeAttr, new Set([act.website]));
    }

    for (const attr of act.attributeNames) {
      rawAttrCounts.set(attr, (rawAttrCounts.get(attr) ?? 0) + 1);
    }

    const phrase = normalizePhrase(act.text);
    const words = phrase.length > 0 ? phrase.split(" ") : [];
    if (phrase.length >= 2 && phrase.length <= 32 && words.length >= 1 && words.length <= 4) {
      const existing = phraseSites.get(phrase);
      if (existing !== undefined) {
        existing.sites.add(act.website);
        existing.count += 1;
      } else {
        phraseSites.set(phrase, { sites: new Set([act.website]), count: 1 });
      }
    }
  }

  // Emit site-agnostic statistical facts (zero website names or brand literals).
  const facts: KnowledgeFact[] = [];
  for (const [actionName, count] of [...opCounts.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    facts.push({
      id: `web.m2w.fact.op.${actionName}`,
      predicate: "web_action_frequency",
      args: [
        { kind: "literal", value: actionName },
        { kind: "literal", value: count }
      ],
      layer: "l2_environment",
      evidenceGrade: "observed_fact",
      source: L2_SOURCE
    });
  }

  for (const [pairKey, stat] of [...tagActionCounts.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (stat.sites.size < 2 || stat.count < 3) continue;
    const [kind, actionName] = pairKey.split("::");
    if (!kind || !actionName) continue;
    facts.push({
      id: `web.m2w.fact.affordance.${kind.replace(/[^a-z0-9]+/gu, "_")}.${actionName}`,
      predicate: "web_kind_action_affordance",
      args: [
        { kind: "literal", value: kind },
        { kind: "literal", value: actionName },
        { kind: "literal", value: stat.count },
        { kind: "literal", value: stat.sites.size }
      ],
      layer: "l2_environment",
      evidenceGrade: "observed_fact",
      source: L2_SOURCE
    });
  }

  for (const [inputType, count] of [...inputTypeCounts.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const siteCount = inputTypeSites.get(inputType)?.size ?? 0;
    if (siteCount < 2 || count < 3) continue;
    facts.push({
      id: `web.m2w.fact.input_type.${inputType.replace(/[^a-z0-9]+/gu, "_")}`,
      predicate: "web_input_type_frequency",
      args: [
        { kind: "literal", value: inputType },
        { kind: "literal", value: count },
        { kind: "literal", value: siteCount }
      ],
      layer: "l2_environment",
      evidenceGrade: "observed_fact",
      source: L2_SOURCE
    });
  }

  let bigramCount = 0;
  for (const [bgKey, stat] of [...bigramCounts.entries()].sort(([, a], [, b]) => b.count - a.count)) {
    if (stat.sites.size < 3 || stat.count < 4 || bigramCount >= 40) continue;
    const [fromPart, toPart] = bgKey.split(">>");
    const [fromKind, fromAction] = (fromPart ?? "").split("::");
    const [toKind, toAction] = (toPart ?? "").split("::");
    if (!fromKind || !fromAction || !toKind || !toAction) continue;
    bigramCount += 1;
    facts.push({
      id: `web.m2w.fact.bigram.${fromKind.replace(/[^a-z0-9]+/gu, "_")}_${fromAction}.${toKind.replace(/[^a-z0-9]+/gu, "_")}_${toAction}`,
      predicate: "web_action_transition_bigram",
      args: [
        { kind: "literal", value: fromKind },
        { kind: "literal", value: fromAction },
        { kind: "literal", value: toKind },
        { kind: "literal", value: toAction },
        { kind: "literal", value: stat.count },
        { kind: "literal", value: stat.sites.size }
      ],
      layer: "l2_environment",
      evidenceGrade: "observed_fact",
      source: L2_SOURCE
    });
  }

  // Cross-website lexicon reinforcement: only keep phrases seen on >= 2 distinct websites matching a general UI concept.
  const conceptForms = new Map<string, { readonly polarity: "positive" | "negative" | "neutral"; readonly forms: Set<string> }>();
  for (const [phrase, stat] of [...phraseSites.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (stat.sites.size < 2) continue;
    for (const mapping of PHRASE_CONCEPT_MAP) {
      if (!mapping.pattern.test(phrase)) continue;
      const bucket = conceptForms.get(mapping.concept);
      if (bucket !== undefined) {
        bucket.forms.add(phrase);
      } else {
        conceptForms.set(mapping.concept, { polarity: mapping.polarity, forms: new Set([phrase]) });
      }
      break;
    }
  }

  const lexicon: ConceptLexiconEntry[] = [];
  for (const [concept, bucket] of [...conceptForms.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const forms = [...bucket.forms].sort();
    if (forms.length === 0) continue;
    lexicon.push({
      id: `web.m2w.lex.${concept}`,
      concept,
      surfaceForms: forms,
      polarity: bucket.polarity,
      partOfSpeech: "phrase",
      layer: "l2_environment",
      evidenceGrade: "observed_fact",
      matchWeight: 0.9,
      source: L2_SOURCE
    });
  }

  // Measure the Hard Observability Projection Gate against EVERY raw Mind2Web DOM attribute observed!
  const rawCandidateRules: ConnectionRule[] = [];
  for (const [rawAttr, count] of [...rawAttrCounts.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (count < 2) continue;
    const envAttr = MIND2WEB_ATTR_TO_WEB_ENV[rawAttr] ?? rawAttr;
    rawCandidateRules.push(
      buildSyntheticAttrCandidateRule(`web.m2w.cand.attr.${rawAttr}`, envAttr, "click")
    );
  }
  const rawGated = filterRulesByObservabilityGate(rawCandidateRules, webEnvironment);

  // Induce strictly-exposed, non-shadowing cross-website affordance FactRules.
  const inducedCandidates: ConnectionRule[] = [];
  for (const [pairKey, stat] of [...tagActionCounts.entries()].sort(([, a], [, b]) => b.count - a.count)) {
    if (stat.sites.size < 5 || stat.count < 15) continue;
    const [kind, actionName] = pairKey.split("::");
    if (!kind || !actionName) continue;
    inducedCandidates.push(buildSyntheticAffordanceFactRule(kind, actionName, stat.count, stat.sites.size));
  }
  const finalAccepted = filterRulesByObservabilityGate(inducedCandidates, webEnvironment);

  return {
    dataset: {
      datasetId: dataset.datasetId,
      license: dataset.license,
      totalRowsAvailable: dataset.totalRowsAvailable,
      sampledTasks: dataset.sampledTasks,
      sampledActions: dataset.actions.length,
      distinctWebsites: dataset.distinctWebsites,
      distinctDomains: dataset.distinctDomains,
      opCounts: sortedRecord(opCounts),
      inputTypeCounts: sortedRecord(inputTypeCounts),
      bigramCount,
      rawAttributeCounts: sortedRecord(rawAttrCounts)
    },
    facts,
    lexicon,
    acceptedRules: finalAccepted.acceptedRules,
    observabilityGap: finalAccepted.report,
    rawCandidateGap: rawGated.report
  };
}
