import type {
  ConceptLexiconEntry,
  ConditionClause,
  ConnectionRule,
  FactRule,
  KnowledgeFact,
  Polarity,
  SymbolicObservation,
  TransitionRule
} from "@fluxiq/contracts/connections";
import type { Environment } from "@fluxiq/contracts/environment-nodes";
import { webEnvironment } from "../environment";
import type {
  Mind2WebContrastDataset,
  Mind2WebContrastiveRuleStats,
  Mind2WebStructuralAction,
  Mind2WebStructuralDataset
} from "./web";

export const MIND2WEB_L2_SOURCE = "dataset:osunlp/Mind2Web@CC-BY-4.0";
export const MIND2WEB_ILP_SOURCE = "dataset:osunlp/Mind2Web@CC-BY-4.0+core.relational_ilp";
export const MIND2WEB_OP_TO_WEB_ACTION: Readonly<Record<string, string>> = {
  CLICK: "click",
  TYPE: "type",
  SELECT: "select",
  HOVER: "hover",
  ENTER: "keypress"
};

const TAG_TO_WEB_KIND: Readonly<Record<string, string>> = {
  button: "button", summary: "button", a: "link", link: "link",
  input: "field", textarea: "field", textbox: "field", searchbox: "field[search]",
  combobox: "select", select: "select", checkbox: "checkbox", radio: "radio", switch: "switch",
  span: "clickable", div: "clickable", p: "clickable", i: "clickable", path: "clickable",
  circle: "clickable", use: "clickable", svg: "clickable", dt: "clickable", generic: "clickable",
  li: "li", listitem: "li", tr: "tr", td: "td", gridcell: "td", th: "th",
  label: "label", img: "img", option: "option", tab: "tab", menuitem: "menuitem", listbox: "listbox",
  h1: "h1", h2: "h2", h3: "h3", h4: "h4", h5: "h5", h6: "h6"
};

const INPUT_TYPE_TO_WEB_KIND: Readonly<Record<string, string>> = {
  search: "field[search]", email: "field:email", password: "field:password",
  tel: "field:tel", phone: "field:tel", number: "field:number", range: "field:number",
  url: "field:url", date: "field:date", checkbox: "checkbox", radio: "radio",
  submit: "button", button: "button", image: "button"
};

export interface PhraseConceptMapping {
  readonly pattern: RegExp;
  readonly concept: string;
  readonly polarity: Polarity;
}

export const MIND2WEB_PHRASE_CONCEPT_MAP: readonly PhraseConceptMapping[] = [
  { pattern: /\b(add to (?:cart|bag|basket|trolley)|buy now)\b/u, concept: "add_to_cart", polarity: "positive" },
  { pattern: /\b(add to (?:list|wishlist|favorites|favourites)|save for later)\b/u, concept: "add_to_list", polarity: "positive" },
  { pattern: /\b(proceed to checkout|go to checkout|checkout|review order)\b/u, concept: "proceed_checkout", polarity: "positive" },
  { pattern: /\b(place order|confirm order|complete purchase|pay now|submit order)\b/u, concept: "confirm_order", polarity: "positive" },
  { pattern: /\b(delete account|delete permanently|close account|terminate account|cancel subscription)\b/u, concept: "delete_permanent", polarity: "negative" },
  { pattern: /\b(book now|reserve now|make reservation|reserve|book)\b/u, concept: "booking_action", polarity: "positive" },
  { pattern: /\b(update search|search results|run search|submit search|search by keyword|search by location|search flights|search|find a store|find)\b/u, concept: "search_submit", polarity: "neutral" },
  { pattern: /\b(apply filters?|filter results|filters?|refine|apply)\b/u, concept: "apply_filter", polarity: "positive" },
  { pattern: /\b(clear all|clear filters|reset filters|remove filters|clear)\b/u, concept: "clear_filters", polarity: "neutral" },
  { pattern: /\b(sort by|sort order|order by|price low to high|price lowest first|lowest price|highest rated|recommended|sort)\b/u, concept: "sort_control", polarity: "neutral" },
  { pattern: /\b(next page|next month|next|load more|show more|see more|view more|more)\b/u, concept: "next_page_control", polarity: "neutral" },
  { pattern: /\b(previous page|previous month|previous|prev)\b/u, concept: "prev_page_control", polarity: "neutral" },
  { pattern: /\b(select size|choose size|size|color|colour|variant|quantity|edition|condition)\b/u, concept: "variant_selector", polarity: "neutral" },
  { pattern: /\b(sign in|log in|login)\b/u, concept: "login_submit", polarity: "neutral" },
  { pattern: /\b(sign up|register|create account|apply now)\b/u, concept: "signup_link", polarity: "positive" },
  { pattern: /\b(reject all|decline all|necessary only|essential only)\b/u, concept: "cookie_reject", polarity: "negative" },
  { pattern: /\b(accept all|accept cookies|allow all)\b/u, concept: "cookie_accept", polarity: "positive" },
  { pattern: /\b(close|dismiss|no thanks|not now|maybe later|skip for now)\b/u, concept: "dismiss_overlay", polarity: "neutral" },
  { pattern: /\b(loading|please wait|fetching)\b/u, concept: "loading_indicator", polarity: "neutral" },
  { pattern: /\b(view details|see details|learn more|read more|view deal|view all)\b/u, concept: "view_details", polarity: "neutral" },
  { pattern: /\b(export|download csv|download report|download)\b/u, concept: "export_data", polarity: "neutral" },
  { pattern: /\b(submit|save changes|save|continue|confirm|done|update)\b/u, concept: "submit_form", polarity: "positive" },
  { pattern: /\b(cancel|discard|remove)\b/u, concept: "cancel_action", polarity: "neutral" },
  { pattern: /\b(first name|last name|full name|middle name|surname)\b/u, concept: "form_name_field", polarity: "neutral" },
  { pattern: /\b(email address|email|phone number|phone|mobile number|zip code|postal code)\b/u, concept: "form_contact_field", polarity: "neutral" },
  { pattern: /\b(pick-?up location|drop-?off location|destination|change location|store locator|locations|city|state)\b/u, concept: "form_location_field", polarity: "neutral" },
  { pattern: /\b(max price|min price|price range|price)\b/u, concept: "price_control", polarity: "neutral" },
  { pattern: /\b(compare prices|compare)\b/u, concept: "compare_control", polarity: "neutral" },
  { pattern: /\b(customer reviews|reviews|ratings)\b/u, concept: "reviews_control", polarity: "neutral" },
  { pattern: /\b(category|categories|menu)\b/u, concept: "menu_control", polarity: "neutral" },
  { pattern: /\b(all dates|check-?in|check-?out|date|today)\b/u, concept: "date_control", polarity: "neutral" },
  { pattern: /\b(distance|miles|radius)\b/u, concept: "distance_filter", polarity: "neutral" },
  { pattern: /\b(follow|subscribe)\b/u, concept: "follow_action", polarity: "positive" },
  { pattern: /\b(deals|offers|featured|explore)\b/u, concept: "deals_link", polarity: "neutral" },
  { pattern: /^(?:select|choose)$/u, concept: "select_control", polarity: "neutral" },
  { pattern: /^(?:add)$/u, concept: "add_action", polarity: "positive" },
  { pattern: /^(?:go)$/u, concept: "go_action", polarity: "neutral" },
  { pattern: /^(?:all)$/u, concept: "all_filter", polarity: "neutral" }
];

const NOISE_UI_TOKENS = new Set<string>([
  "january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december",
  "jan", "feb", "mar", "apr", "jun", "jul", "aug", "sep", "sept", "oct", "nov", "dec",
  "mon", "tue", "wed", "thu", "fri", "sat", "sun", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
  "am", "pm", "new york", "new york ny", "los angeles", "california", "boston", "columbus", "chicago", "houston", "miami", "seattle", "texas", "florida",
  "nba", "nfl", "mlb", "nhl", "ncaa", "soccer", "football", "basketball", "baseball", "rock", "pop", "jazz", "black", "white", "red", "blue", "green",
  "men", "women", "kids", "music", "sports", "flights", "hotels", "restaurants", "concerts", "flight status", "my trips", "travel info", "careers",
  "scores", "stats", "schedules", "finance", "community", "gift cards", "store", "products", "reservations", "new", "year", "under", "from", "to"
]);

const STOP_VERBS = new Set<string>(["the", "a", "an", "in", "on", "at", "for", "of", "to", "is", "are", "was", "i", "my", "please", "can", "could", "would"]);
const LEADING_PREPOSITIONS = new Set<string>(["in", "at", "on", "for", "from", "to", "with", "under", "below", "over", "above", "of", "as", "by", "between", "into", "near", "around", "until", "before", "after"]);
const CROSS_SITE_QUORUM = 3;
const CONCEPT_SITE_QUORUM = 2;
const AFFORDANCE_SUPPORT_QUORUM = 5;
const NGRAM_SUPPORT_QUORUM = 4;
const VERB_SUPPORT_QUORUM = 4;
const SLOT_SUPPORT_QUORUM = 3;
const RULE_SITE_QUORUM = 3;
const POSITIVE_WITNESS_QUORUM = 6;
const NEGATIVE_WITNESS_QUORUM = 12;

export function mapMind2WebKind(tag: string, roleAttr?: string, inputTypeAttr?: string): string | undefined {
  const loweredTag = tag.trim().toLowerCase();
  const loweredType = inputTypeAttr?.trim().toLowerCase();
  if (loweredTag === "input" && loweredType) {
    const typedKind = INPUT_TYPE_TO_WEB_KIND[loweredType];
    if (typedKind !== undefined) return typedKind;
  }
  const byTag = TAG_TO_WEB_KIND[loweredTag];
  if (byTag !== undefined) return byTag;
  return roleAttr ? TAG_TO_WEB_KIND[roleAttr.trim().toLowerCase()] : undefined;
}

export function normalizeMind2WebPhrase(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\s+-\s+.*$/u, "")
    .replace(/[^a-z\s'-]+/gu, " ")
    .replace(/\s+/gu, " ")
    .replace(/\s+(?:required|button)$/u, "")
    .trim();
}

export function matchMind2WebConcept(phrase: string): PhraseConceptMapping | undefined {
  return MIND2WEB_PHRASE_CONCEPT_MAP.find((mapping) => mapping.pattern.test(phrase));
}

function slugifyId(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]+/gu, "_").replace(/^_+|_+$/gu, "");
}

function makeFact(id: string, predicate: string, args: readonly (string | number | boolean | null)[], source = MIND2WEB_L2_SOURCE): KnowledgeFact {
  return {
    id,
    predicate,
    args: args.map((value) => ({ kind: "literal" as const, value })),
    layer: "l2_environment",
    evidenceGrade: "observed_fact",
    source
  };
}

function bumpStat(map: Map<string, { readonly sites: Set<string>; count: number }>, key: string, website: string): void {
  const existing = map.get(key);
  if (existing !== undefined) {
    existing.sites.add(website);
    existing.count += 1;
  } else {
    map.set(key, { sites: new Set([website]), count: 1 });
  }
}

function extractTaskVerb(task: string): string | undefined {
  for (const tok of task.toLowerCase().replace(/[^a-z\s]+/gu, " ").trim().split(/\s+/u)) {
    if (tok.length > 1 && !STOP_VERBS.has(tok)) {
      return tok;
    }
  }
  return undefined;
}

function classifyValueShape(rawValue: string): string {
  const v = rawValue.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(v)) return "email";
  if (/^\d{4}-\d{2}-\d{2}$/u.test(v) || /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}\b/iu.test(v) || /^\d{1,2}\/\d{1,2}(?:\/\d{2,4})?$/u.test(v)) return "date";
  if (/^\d{1,2}(?::\d{2})?\s*(?:am|pm)$/iu.test(v)) return "time";
  if (/^\d{5}(?:-\d{4})?$/u.test(v)) return "postal_code";
  if (/^\$?\d+(?:\.\d{1,2})?$/u.test(v)) return "number";
  return /^[a-z]{2,4}$/iu.test(v) ? "short_code" : "phrase";
}

function extractLeftPreposition(task: string, rawValue: string): string | undefined {
  const needle = rawValue.trim().toLowerCase();
  if (needle.length < 2) return undefined;
  const idx = task.toLowerCase().indexOf(needle);
  if (idx <= 0) return undefined;
  const prefix = task.toLowerCase().slice(0, idx).replace(/[^a-z\s]+/gu, " ").trim();
  if (prefix.length === 0) return undefined;
  const words = prefix.split(/\s+/u);
  const prev = words[words.length - 1];
  if (prev !== undefined && LEADING_PREPOSITIONS.has(prev)) return prev;
  const prev2 = words[words.length - 2];
  return prev2 !== undefined && LEADING_PREPOSITIONS.has(prev2) ? prev2 : undefined;
}

function buildBrandTokenSet(actions: readonly Mind2WebStructuralAction[]): ReadonlySet<string> {
  const rawSites = new Set<string>();
  for (const act of actions) {
    const cleaned = act.website.toLowerCase().trim();
    if (cleaned.length === 0) continue;
    rawSites.add(cleaned);
    for (const part of cleaned.split(/[.\-_]/u)) {
      if (part.length >= 4 && !MIND2WEB_PHRASE_CONCEPT_MAP.some((m) => m.pattern.test(part))) rawSites.add(part);
    }
  }
  return rawSites;
}

function isBrandOrNoisePhrase(phrase: string, brandTokens: ReadonlySet<string>): boolean {
  if (NOISE_UI_TOKENS.has(phrase) || brandTokens.has(phrase)) return true;
  if (/[.!?]/u.test(phrase)) return true;
  const words = phrase.split(" ");
  if (words.some((w) => brandTokens.has(w) && w.length >= 5)) return true;
  if (/^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|mon|tue|wed|thu|fri|sat|sun)\b/u.test(phrase) && words.length <= 2) return true;
  return words.every((w) => w.length <= 2 && w !== "go");
}

export interface Mind2WebMinedFactsOutput {
  readonly facts: readonly KnowledgeFact[];
  readonly lexicon: readonly ConceptLexiconEntry[];
  readonly bigramCount: number;
  readonly trigramCount: number;
  readonly taskVerbPriorCount: number;
  readonly taskSlotAlignmentCount: number;
  readonly crossSitePhraseCount: number;
  readonly rescuedActionCount: number;
  readonly unmappedActionCount: number;
  readonly tagActionCounts: ReadonlyMap<string, { readonly sites: Set<string>; count: number }>;
  readonly conceptActionCounts: ReadonlyMap<string, { readonly sites: Set<string>; count: number; readonly kind: string; readonly concept: string; readonly polarity: Polarity; readonly action: string; readonly forms: Set<string> }>;
  readonly opCounts: ReadonlyMap<string, number>;
  readonly inputTypeCounts: ReadonlyMap<string, number>;
  readonly rawAttrCounts: ReadonlyMap<string, number>;
}

/**
 * Mines rescued affordances, ALL qualifying bigrams & trigrams, task-verb -> UI-action
 * priors, value-in-task slot alignments, and brand-filtered cross-site UI phrases across
 * the full Mind2Web structural dataset (`CC-BY-4.0`).
 */
export function mineMind2WebStructuralDataset(dataset: Mind2WebStructuralDataset): Mind2WebMinedFactsOutput {
  const brandTokens = buildBrandTokenSet(dataset.actions);
  const rawAttrCounts = new Map<string, number>();
  const opCounts = new Map<string, number>();
  const inputTypeCounts = new Map<string, number>();
  const inputTypeSites = new Map<string, Set<string>>();
  const tagActionCounts = new Map<string, { readonly sites: Set<string>; count: number }>();
  const conceptActionCounts = new Map<string, { readonly sites: Set<string>; count: number; readonly kind: string; readonly concept: string; readonly polarity: Polarity; readonly action: string; readonly forms: Set<string> }>();
  const bigramCounts = new Map<string, { readonly sites: Set<string>; count: number }>();
  const trigramCounts = new Map<string, { readonly sites: Set<string>; count: number }>();
  const verbActionCounts = new Map<string, { readonly sites: Set<string>; count: number; readonly verb: string; readonly kind: string; readonly action: string }>();
  const verbTotals = new Map<string, number>();
  const slotCounts = new Map<string, { readonly sites: Set<string>; count: number; readonly prep: string; readonly shape: string; readonly kind: string; readonly action: string }>();
  const phraseStats = new Map<string, { readonly sites: Set<string>; count: number; readonly actions: Map<string, number>; readonly kinds: Map<string, number> }>();

  let rescuedActionCount = 0;
  let unmappedActionCount = 0;
  const history: { readonly taskKey: string; readonly stepIdx: number; readonly kind: string; readonly action: string }[] = [];

  for (const act of dataset.actions) {
    const mappedAction = MIND2WEB_OP_TO_WEB_ACTION[act.op] ?? "click";
    opCounts.set(mappedAction, (opCounts.get(mappedAction) ?? 0) + 1);
    for (const attr of act.attributeNames) rawAttrCounts.set(attr, (rawAttrCounts.get(attr) ?? 0) + 1);

    if (act.inputTypeAttr && act.inputTypeAttr.length <= 24) {
      inputTypeCounts.set(act.inputTypeAttr, (inputTypeCounts.get(act.inputTypeAttr) ?? 0) + 1);
      const sites = inputTypeSites.get(act.inputTypeAttr);
      if (sites !== undefined) sites.add(act.website);
      else inputTypeSites.set(act.inputTypeAttr, new Set([act.website]));
    }

    const mappedKind = mapMind2WebKind(act.tag, act.roleAttr, act.inputTypeAttr);
    if (mappedKind !== undefined) {
      rescuedActionCount += 1;
      bumpStat(tagActionCounts, `${mappedKind}::${mappedAction}`, act.website);

      const taskKey = act.taskIndex !== undefined ? String(act.taskIndex) : `${act.website}::${act.task}`;
      const stepIdx = act.stepIndex ?? -1;
      const prev = history[history.length - 1];
      if (prev !== undefined && (prev.taskKey !== taskKey || (stepIdx >= 0 && stepIdx !== prev.stepIdx + 1))) history.length = 0;
      history.push({ taskKey, stepIdx, kind: mappedKind, action: mappedAction });
      if (history.length >= 2) {
        const a = history[history.length - 2]!;
        const b = history[history.length - 1]!;
        bumpStat(bigramCounts, `${a.kind}::${a.action}>>${b.kind}::${b.action}`, act.website);
      }
      if (history.length >= 3) {
        const a = history[history.length - 3]!;
        const b = history[history.length - 2]!;
        const c = history[history.length - 1]!;
        bumpStat(trigramCounts, `${a.kind}::${a.action}>>${b.kind}::${b.action}>>${c.kind}::${c.action}`, act.website);
      }

      const verb = extractTaskVerb(act.task);
      if (verb !== undefined) {
        verbTotals.set(verb, (verbTotals.get(verb) ?? 0) + 1);
        const vaKey = `${verb}::${mappedKind}::${mappedAction}`;
        const existingVa = verbActionCounts.get(vaKey);
        if (existingVa !== undefined) {
          existingVa.sites.add(act.website);
          existingVa.count += 1;
        } else {
          verbActionCounts.set(vaKey, { sites: new Set([act.website]), count: 1, verb, kind: mappedKind, action: mappedAction });
        }
      }

      if ((act.op === "TYPE" || act.op === "SELECT") && act.value.trim().length > 0) {
        const prep = extractLeftPreposition(act.task, act.value);
        if (prep !== undefined) {
          const shape = classifyValueShape(act.value);
          const sKey = `${prep}::${shape}::${mappedKind}::${mappedAction}`;
          const existingSlot = slotCounts.get(sKey);
          if (existingSlot !== undefined) {
            existingSlot.sites.add(act.website);
            existingSlot.count += 1;
          } else {
            slotCounts.set(sKey, { sites: new Set([act.website]), count: 1, prep, shape, kind: mappedKind, action: mappedAction });
          }
        }
      }
    } else {
      unmappedActionCount += 1;
      history.length = 0;
    }

    const phrase = normalizeMind2WebPhrase(act.text);
    if (phrase.length >= 2) {
      const existingPhrase = phraseStats.get(phrase);
      if (existingPhrase !== undefined) {
        existingPhrase.sites.add(act.website);
        existingPhrase.count += 1;
        existingPhrase.actions.set(mappedAction, (existingPhrase.actions.get(mappedAction) ?? 0) + 1);
        if (mappedKind !== undefined) existingPhrase.kinds.set(mappedKind, (existingPhrase.kinds.get(mappedKind) ?? 0) + 1);
      } else {
        phraseStats.set(phrase, {
          sites: new Set([act.website]),
          count: 1,
          actions: new Map([[mappedAction, 1]]),
          kinds: mappedKind !== undefined ? new Map([[mappedKind, 1]]) : new Map()
        });
      }

      if (mappedKind !== undefined) {
        const mapping = matchMind2WebConcept(phrase);
        if (mapping !== undefined && !brandTokens.has(phrase)) {
          const ck = `${mappedKind}::${mapping.concept}::${mappedAction}`;
          const existingC = conceptActionCounts.get(ck);
          if (existingC !== undefined) {
            existingC.sites.add(act.website);
            existingC.count += 1;
            existingC.forms.add(phrase);
          } else {
            conceptActionCounts.set(ck, { sites: new Set([act.website]), count: 1, kind: mappedKind, concept: mapping.concept, polarity: mapping.polarity, action: mappedAction, forms: new Set([phrase]) });
          }
        }
      }
    }
  }

  const facts: KnowledgeFact[] = [];
  for (const [actionName, count] of [...opCounts.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    facts.push(makeFact(`web.m2w.fact.op.${actionName}`, "web_action_frequency", [actionName, count]));
  }
  for (const [pairKey, stat] of [...tagActionCounts.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (stat.sites.size < CONCEPT_SITE_QUORUM || stat.count < SLOT_SUPPORT_QUORUM) continue;
    const [kind, actionName] = pairKey.split("::");
    if (kind && actionName) facts.push(makeFact(`web.m2w.fact.affordance.${slugifyId(kind)}.${actionName}`, "web_kind_action_affordance", [kind, actionName, stat.count, stat.sites.size]));
  }
  for (const [inputType, count] of [...inputTypeCounts.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const siteCount = inputTypeSites.get(inputType)?.size ?? 0;
    if (siteCount >= CONCEPT_SITE_QUORUM && count >= SLOT_SUPPORT_QUORUM) {
      facts.push(makeFact(`web.m2w.fact.input_type.${slugifyId(inputType)}`, "web_input_type_frequency", [inputType, count, siteCount]));
    }
  }

  let bigramCount = 0;
  for (const [bgKey, stat] of [...bigramCounts.entries()].sort(([, a], [, b]) => b.count - a.count)) {
    if (stat.sites.size < CROSS_SITE_QUORUM || stat.count < NGRAM_SUPPORT_QUORUM) continue;
    const [fromPart, toPart] = bgKey.split(">>");
    const [fromKind, fromAction] = (fromPart ?? "").split("::");
    const [toKind, toAction] = (toPart ?? "").split("::");
    if (!fromKind || !fromAction || !toKind || !toAction) continue;
    bigramCount += 1;
    facts.push(makeFact(`web.m2w.fact.bigram.${slugifyId(fromKind)}_${fromAction}.${slugifyId(toKind)}_${toAction}`, "web_action_transition_bigram", [fromKind, fromAction, toKind, toAction, stat.count, stat.sites.size]));
  }

  let trigramCount = 0;
  for (const [tgKey, stat] of [...trigramCounts.entries()].sort(([, a], [, b]) => b.count - a.count)) {
    if (stat.sites.size < CROSS_SITE_QUORUM || stat.count < NGRAM_SUPPORT_QUORUM) continue;
    const parts = tgKey.split(">>");
    const [k1, a1] = (parts[0] ?? "").split("::");
    const [k2, a2] = (parts[1] ?? "").split("::");
    const [k3, a3] = (parts[2] ?? "").split("::");
    if (!k1 || !a1 || !k2 || !a2 || !k3 || !a3) continue;
    trigramCount += 1;
    facts.push(makeFact(`web.m2w.fact.trigram.${slugifyId(k1)}_${a1}.${slugifyId(k2)}_${a2}.${slugifyId(k3)}_${a3}`, "web_action_transition_trigram", [k1, a1, k2, a2, k3, a3, stat.count, stat.sites.size]));
  }

  let taskVerbPriorCount = 0;
  for (const stat of [...verbActionCounts.values()].sort((a, b) => b.count - a.count || a.verb.localeCompare(b.verb))) {
    if (stat.sites.size < CROSS_SITE_QUORUM || stat.count < VERB_SUPPORT_QUORUM) continue;
    const sharePct = Math.round((stat.count / (verbTotals.get(stat.verb) ?? stat.count)) * 100);
    taskVerbPriorCount += 1;
    facts.push(makeFact(`web.m2w.fact.verb_prior.${slugifyId(stat.verb)}.${slugifyId(stat.kind)}.${stat.action}`, "web_task_verb_action_prior", [stat.verb, stat.kind, stat.action, stat.count, stat.sites.size, sharePct]));
  }

  let taskSlotAlignmentCount = 0;
  for (const stat of [...slotCounts.values()].sort((a, b) => b.count - a.count)) {
    if (stat.sites.size < CROSS_SITE_QUORUM || stat.count < SLOT_SUPPORT_QUORUM) continue;
    taskSlotAlignmentCount += 1;
    facts.push(makeFact(`web.m2w.fact.slot_align.${slugifyId(stat.prep)}.${slugifyId(stat.shape)}.${slugifyId(stat.kind)}.${stat.action}`, "web_task_slot_alignment", [stat.prep, stat.shape, stat.kind, stat.action, stat.count, stat.sites.size]));
  }

  const conceptForms = new Map<string, { readonly polarity: Polarity; readonly forms: Set<string> }>();
  const discoveredUnmapped: { readonly phrase: string; readonly action: string }[] = [];
  let crossSitePhraseCount = 0;
  for (const [phrase, stat] of [...phraseStats.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (stat.sites.size < CONCEPT_SITE_QUORUM || brandTokens.has(phrase)) continue;
    const mapping = matchMind2WebConcept(phrase);
    if (mapping !== undefined) {
      const bucket = conceptForms.get(mapping.concept);
      if (bucket !== undefined) bucket.forms.add(phrase);
      else conceptForms.set(mapping.concept, { polarity: mapping.polarity, forms: new Set([phrase]) });
    }
    if (stat.sites.size >= CROSS_SITE_QUORUM && !isBrandOrNoisePhrase(phrase, brandTokens)) {
      const domAction = [...stat.actions.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? "click";
      const domKind = [...stat.kinds.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? "clickable";
      crossSitePhraseCount += 1;
      facts.push(makeFact(`web.m2w.fact.ui_phrase.${slugifyId(phrase)}`, "web_cross_site_phrase", [phrase, stat.count, stat.sites.size, domKind, domAction]));
      if (mapping === undefined) discoveredUnmapped.push({ phrase, action: domAction });
    }
  }

  const lexicon: ConceptLexiconEntry[] = [];
  for (const [concept, bucket] of [...conceptForms.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const forms = [...bucket.forms].sort();
    if (forms.length === 0) continue;
    lexicon.push({
      id: `web.m2w.lex.${concept}`, concept, surfaceForms: forms, polarity: bucket.polarity,
      partOfSpeech: "phrase", layer: "l2_environment", evidenceGrade: "observed_fact", matchWeight: 0.9, source: MIND2WEB_L2_SOURCE
    });
  }
  for (const entry of discoveredUnmapped) {
    lexicon.push({
      id: `web.m2w.lex.phrase.${slugifyId(entry.phrase)}`, concept: `ui_phrase_${slugifyId(entry.phrase)}`,
      surfaceForms: [entry.phrase], polarity: "neutral", partOfSpeech: "phrase",
      layer: "l2_environment", evidenceGrade: "observed_fact", matchWeight: 0.75, source: MIND2WEB_L2_SOURCE
    });
  }

  return {
    facts, lexicon, bigramCount, trigramCount, taskVerbPriorCount, taskSlotAlignmentCount,
    crossSitePhraseCount, rescuedActionCount, unmappedActionCount, tagActionCounts,
    conceptActionCounts, opCounts, inputTypeCounts, rawAttrCounts
  };
}

interface IlpSample {
  readonly sampleId: string;
  readonly contextKey: string;
  readonly beforeObservations: readonly SymbolicObservation[];
  readonly action: string;
  readonly targetNodeId: string;
  readonly afterObservations: readonly never[];
  readonly stateDiff: { readonly nodesAdded: readonly never[]; readonly nodesRemoved: readonly never[]; readonly attrsChanged: readonly never[]; readonly contextChanged: readonly never[] };
  readonly outcome: "matched" | "unexpected";
}

export type CoreInduceRelationalRuleFn = (input: {
  readonly ruleId: string;
  readonly action: string;
  readonly positiveSamples: readonly IlpSample[];
  readonly counterexamples: readonly IlpSample[];
  readonly environment: Environment;
  readonly layer?: "l2_environment";
  readonly allowedPredicates?: readonly string[];
  readonly source?: string;
}) => { readonly ok: boolean; readonly rule?: TransitionRule };

function makeObsSample(sampleId: string, contextKey: string, action: string, kind: string, outcome: "matched" | "unexpected", concept?: { readonly name: string; readonly polarity: Polarity }): IlpSample {
  const targetNodeId = `n_${slugifyId(sampleId)}`;
  const beforeObservations: SymbolicObservation[] = [
    { id: `obs_${sampleId}_kind`, predicate: "node_attr", args: [{ kind: "nodeId", nodeId: targetNodeId }, { kind: "literal", value: "kind" }, { kind: "literal", value: kind }], truth: "true", evidenceGrade: "observed_fact", stepIndex: 0, observedAtMs: 0, source: "observed" }
  ];
  if (concept !== undefined) {
    beforeObservations.push({ id: `obs_${sampleId}_concept`, predicate: "phrase_concept", args: [{ kind: "nodeId", nodeId: targetNodeId }, { kind: "literal", value: concept.name }, { kind: "literal", value: concept.polarity }], truth: "true", evidenceGrade: "observed_fact", stepIndex: 0, observedAtMs: 0, source: "observed" });
  }
  return {
    sampleId, contextKey, beforeObservations, action, targetNodeId, afterObservations: [],
    stateDiff: { nodesAdded: [], nodesRemoved: [], attrsChanged: [], contextChanged: [] }, outcome
  };
}

function canonicalClauseBodyKey(clauses: readonly ConditionClause[]): string {
  return [...clauses]
    .map((c) => `${c.expectedTruth ?? "true"}:${c.atom.predicate}(${c.atom.args.map((a) => a.kind === "variable" ? a.name : a.kind === "literal" ? JSON.stringify(a.value) : a.nodeId).join(",")})`)
    .sort()
    .join("&");
}

function toFactRule(id: string, name: string, clauses: readonly ConditionClause[], predicate: string, extraArgs: readonly string[], supportCount: number, distinctSites: number, source: string): FactRule {
  return {
    kind: "fact", id, name, stratum: 0, layer: "l2_environment", evidenceGrade: "observed_fact",
    provenance: { supportCount, distinctContextCount: distinctSites, logicalCounterexampleCount: 0, environmentFaultCount: 0, specificity: clauses.length, recencyMs: 1_000, linguisticMatchStrength: 1, supportIds: [source], logicalCounterexampleIds: [], source },
    when: [...clauses],
    assert: { predicate, args: [{ kind: "variable", name: "$target", valueType: "nodeId" }, ...extraArgs.map((value) => ({ kind: "literal" as const, value }))] },
    enabled: true
  };
}

/**
 * Induces verified, site-agnostic Web L2 `FactRule`s from Mind2Web positive-vs-negative
 * pairs using Core's real `induceRelationalRule` (when supplied), strictly over exposed
 * `WEB_SHOWN_ATTRIBUTES` (`kind` and grounded `phrase_concept`).
 */
export function induceMind2WebContrastiveRules(params: {
  readonly dataset: Mind2WebStructuralDataset;
  readonly mined: Mind2WebMinedFactsOutput;
  readonly contrastDataset?: Mind2WebContrastDataset;
  readonly induceRelationalRule?: CoreInduceRelationalRuleFn;
  readonly environment?: Environment;
}): { readonly candidateRules: readonly ConnectionRule[]; readonly stats: Mind2WebContrastiveRuleStats } {
  const { mined, contrastDataset, induceRelationalRule, environment = webEnvironment } = params;
  const candidateRules: ConnectionRule[] = [];
  const seenKeys = new Set<string>();
  let candidateGroupsTested = 0;
  let rulesInduced = 0;
  let rulesRejectedNoSeparation = 0;
  let rulesDeduplicated = 0;
  let realNegCandidateStepsUsed = 0;
  let crossActionContrastGroupsUsed = 0;

  if (induceRelationalRule === undefined) {
    for (const [pairKey, stat] of [...mined.tagActionCounts.entries()].sort(([, a], [, b]) => b.count - a.count)) {
      if (stat.sites.size < RULE_SITE_QUORUM || stat.count < AFFORDANCE_SUPPORT_QUORUM) continue;
      const [kind, actionName] = pairKey.split("::");
      if (!kind || !actionName) continue;
      const rule = toFactRule(
        `web.m2w.rule.afford.${slugifyId(kind)}.${actionName}`, `Mind2Web observed ${kind} -> ${actionName} affordance`,
        [
          { atom: { predicate: "node_attr", args: [{ kind: "variable", name: "$target", valueType: "nodeId" }, { kind: "literal", value: "kind" }, { kind: "literal", value: kind }] } },
          { atom: { predicate: "offers_action", args: [{ kind: "variable", name: "$target", valueType: "nodeId" }, { kind: "literal", value: actionName }] } }
        ],
        "web_observed_affordance", [actionName], stat.count, stat.sites.size, MIND2WEB_L2_SOURCE
      );
      const dedupKey = `${rule.assert.predicate}::${canonicalClauseBodyKey(rule.when)}`;
      if (seenKeys.has(dedupKey)) {
        rulesDeduplicated += 1;
        continue;
      }
      seenKeys.add(dedupKey);
      candidateRules.push(rule);
      rulesInduced += 1;
    }
    return { candidateRules, stats: { candidateGroupsTested: candidateRules.length, rulesInduced, rulesRejectedNoSeparation: 0, rulesDeduplicated, realNegCandidateStepsUsed: 0, crossActionContrastGroupsUsed: 0, usedCoreRelationalIlp: false } };
  }

  const negsByActionKind = new Map<string, { readonly website: string; readonly kind: string; readonly concept?: { readonly name: string; readonly polarity: Polarity } }[]>();
  if (contrastDataset !== undefined) {
    for (const step of contrastDataset.steps) {
      const actionName = MIND2WEB_OP_TO_WEB_ACTION[step.op] ?? "click";
      const posKind = mapMind2WebKind(step.positive.tag, step.positive.roleAttr, step.positive.inputTypeAttr);
      if (posKind === undefined) continue;
      realNegCandidateStepsUsed += 1;
      const posKey = `${posKind}::${actionName}`;
      const bucket = negsByActionKind.get(posKey) ?? [];
      for (const neg of step.negatives) {
        const negKind = mapMind2WebKind(neg.tag, neg.roleAttr, neg.inputTypeAttr);
        if (negKind === undefined) continue;
        const negMap = matchMind2WebConcept(normalizeMind2WebPhrase(neg.text));
        bucket.push({ website: step.website, kind: negKind, ...(negMap !== undefined ? { concept: { name: negMap.concept, polarity: negMap.polarity } } : {}) });
      }
      negsByActionKind.set(posKey, bucket);
    }
  }

  const allAffordPairs = [...mined.tagActionCounts.entries()].filter(([, stat]) => stat.sites.size >= RULE_SITE_QUORUM && stat.count >= AFFORDANCE_SUPPORT_QUORUM).sort(([, a], [, b]) => b.count - a.count);
  for (const [pairKey, stat] of allAffordPairs) {
    const [kind, actionName] = pairKey.split("::");
    if (!kind || !actionName) continue;
    candidateGroupsTested += 1;
    const positives: IlpSample[] = [];
    for (const site of [...stat.sites].sort()) {
      if (positives.length >= POSITIVE_WITNESS_QUORUM) break;
      positives.push(makeObsSample(`pos_${slugifyId(kind)}_${actionName}_${site}`, site, actionName, kind, "matched"));
    }
    const counterexamples: IlpSample[] = [];
    for (const neg of negsByActionKind.get(pairKey) ?? []) {
      if (neg.kind === kind || counterexamples.length >= NEGATIVE_WITNESS_QUORUM) continue;
      counterexamples.push(makeObsSample(`neg_dom_${slugifyId(kind)}_${counterexamples.length}`, neg.website, actionName, neg.kind, "unexpected"));
    }
    if (counterexamples.length < NEGATIVE_WITNESS_QUORUM) {
      crossActionContrastGroupsUsed += 1;
      for (const [otherKey] of allAffordPairs) {
        if (counterexamples.length >= NEGATIVE_WITNESS_QUORUM) break;
        const [otherKind, otherAction] = otherKey.split("::");
        if (!otherKind || !otherAction || otherKind === kind) continue;
        counterexamples.push(makeObsSample(`neg_x_${slugifyId(otherKind)}_${counterexamples.length}`, `contrast:${otherKind}`, otherAction, otherKind, "unexpected"));
      }
    }
    const result = induceRelationalRule({ ruleId: `web.m2w.ilp.afford.${slugifyId(kind)}.${actionName}`, action: actionName, positiveSamples: positives, counterexamples, environment, layer: "l2_environment", allowedPredicates: ["node_attr", "phrase_concept"], source: MIND2WEB_ILP_SOURCE });
    if (!result.ok || result.rule === undefined) {
      rulesRejectedNoSeparation += 1;
      continue;
    }
    const bodyKey = `web_observed_affordance::${canonicalClauseBodyKey(result.rule.when)}`;
    if (seenKeys.has(bodyKey)) {
      rulesDeduplicated += 1;
      continue;
    }
    seenKeys.add(bodyKey);
    candidateRules.push(toFactRule(`web.m2w.rule.afford.${slugifyId(kind)}.${actionName}`, `Mind2Web ILP-verified ${kind} -> ${actionName} affordance`, result.rule.when, "web_observed_affordance", [actionName], stat.count, stat.sites.size, MIND2WEB_ILP_SOURCE));
    rulesInduced += 1;
  }

  const allConceptPairs = [...mined.conceptActionCounts.values()].filter((e) => e.sites.size >= RULE_SITE_QUORUM && e.count >= NGRAM_SUPPORT_QUORUM).sort((a, b) => b.sites.size - a.sites.size || b.count - a.count);
  for (const entry of allConceptPairs) {
    candidateGroupsTested += 1;
    const positives: IlpSample[] = [];
    for (const site of [...entry.sites].sort()) {
      if (positives.length >= POSITIVE_WITNESS_QUORUM) break;
      positives.push(makeObsSample(`cpos_${slugifyId(entry.kind)}_${entry.concept}_${site}`, site, entry.action, entry.kind, "matched", { name: entry.concept, polarity: entry.polarity }));
    }
    const counterexamples: IlpSample[] = [];
    for (const neg of negsByActionKind.get(`${entry.kind}::${entry.action}`) ?? []) {
      if (neg.concept?.name === entry.concept || neg.kind !== entry.kind || counterexamples.length >= NEGATIVE_WITNESS_QUORUM) continue;
      counterexamples.push(makeObsSample(`cneg_dom_${entry.concept}_${counterexamples.length}`, neg.website, entry.action, neg.kind, "unexpected", neg.concept));
    }
    if (counterexamples.length < NEGATIVE_WITNESS_QUORUM) {
      crossActionContrastGroupsUsed += 1;
      for (const other of allConceptPairs) {
        if (counterexamples.length >= NEGATIVE_WITNESS_QUORUM) break;
        if (other.concept === entry.concept || (other.kind !== entry.kind && other.action !== entry.action)) continue;
        counterexamples.push(makeObsSample(`cneg_x_${other.concept}_${counterexamples.length}`, `contrast:${other.concept}`, other.action, other.kind, "unexpected", { name: other.concept, polarity: other.polarity }));
      }
    }
    const result = induceRelationalRule({ ruleId: `web.m2w.ilp.concept.${slugifyId(entry.kind)}.${entry.concept}.${entry.action}`, action: entry.action, positiveSamples: positives, counterexamples, environment, layer: "l2_environment", allowedPredicates: ["node_attr", "phrase_concept"], source: MIND2WEB_ILP_SOURCE });
    if (!result.ok || result.rule === undefined) {
      rulesRejectedNoSeparation += 1;
      continue;
    }
    const bodyKey = `web_contrast_affordance::${canonicalClauseBodyKey(result.rule.when)}`;
    if (seenKeys.has(bodyKey)) {
      rulesDeduplicated += 1;
      continue;
    }
    seenKeys.add(bodyKey);
    candidateRules.push(toFactRule(`web.m2w.rule.concept.${slugifyId(entry.kind)}.${entry.concept}.${entry.action}`, `Mind2Web ILP-verified ${entry.kind} (${entry.concept}) -> ${entry.action}`, result.rule.when, "web_contrast_affordance", [entry.action, entry.concept], entry.count, entry.sites.size, MIND2WEB_ILP_SOURCE));
    rulesInduced += 1;
  }

  return { candidateRules, stats: { candidateGroupsTested, rulesInduced, rulesRejectedNoSeparation, rulesDeduplicated, realNegCandidateStepsUsed, crossActionContrastGroupsUsed, usedCoreRelationalIlp: true } };
}
