// Moonshot #20: Margin-based rule-weight auto-tuner with leave-one-industry-out
// cross-validation and a strict zero-regression safety gate (zero LLM calls).

import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_CORPUS_DIR = path.join(".fluxiq", "real-web-lab", "replay-corpus");
const DEFAULT_MIN_MULTIPLIER = 0.5;
const DEFAULT_MAX_MULTIPLIER = 2.0;
const DEFAULT_STEP_SIZES = Object.freeze([0.25, 0.1, 0.05]);
const DEFAULT_MAX_EPOCHS = 6;
const DEFAULT_L2_LAMBDA = 0.05;
const DEFAULT_TARGET_MARGIN = 1.0;
const DEFAULT_MIN_IMPROVEMENT = 1e-6;
const DEFAULT_PASS_RATE_BONUS = 0.0;
const WEIGHT_PRECISION_DECIMALS = 6;
const SCORE_PRECISION_DECIMALS = 6;
const FLOAT_EPSILON = 1e-9;
const MIN_CV_INDUSTRIES = 2;

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const roundTo = (value, decimals) => Number(value.toFixed(decimals));
const clamp = (value, lo, hi) => (value < lo ? lo : value > hi ? hi : value);
const normalizeIndustry = (raw) => (typeof raw === "string" && raw.trim().length > 0 ? raw.trim().toLowerCase() : "unknown");

function sortedWeightCopy(weights) {
  return Object.fromEntries(
    Object.entries(weights)
      .sort((a, b) => cmp(a[0], b[0]))
      .map(([k, v]) => [k, roundTo(v, WEIGHT_PRECISION_DECIMALS)])
  );
}

function assertFinite(value, label, predicate, hint) {
  if (typeof value !== "number" || !Number.isFinite(value) || !predicate(value)) {
    throw new Error(`rule_tuner.invalid_${label}: Expected ${hint}, got ${String(value)}.`);
  }
  return value;
}

function validateOptions(rawOptions) {
  const opts = rawOptions && typeof rawOptions === "object" ? rawOptions : {};
  const minMultiplier = assertFinite(opts.minMultiplier ?? DEFAULT_MIN_MULTIPLIER, "min_multiplier", (v) => v > 0, "finite number > 0");
  const maxMultiplier = assertFinite(opts.maxMultiplier ?? DEFAULT_MAX_MULTIPLIER, "max_multiplier", (v) => v >= minMultiplier, `finite number >= ${minMultiplier}`);
  const stepSizes = (Array.isArray(opts.stepSizes) && opts.stepSizes.length > 0 ? opts.stepSizes : DEFAULT_STEP_SIZES)
    .map((s) => assertFinite(Number(s), "step_size", (v) => v > 0, "finite step > 0"));
  const maxEpochs = assertFinite(opts.maxEpochs ?? DEFAULT_MAX_EPOCHS, "max_epochs", (v) => Number.isInteger(v) && v >= 1, "positive integer");
  const l2Lambda = assertFinite(opts.l2Lambda ?? DEFAULT_L2_LAMBDA, "l2_lambda", (v) => v >= 0, "finite number >= 0");
  const targetMargin = assertFinite(opts.targetMargin ?? DEFAULT_TARGET_MARGIN, "target_margin", (v) => v > 0, "finite number > 0");
  const minImprovement = assertFinite(opts.minImprovement ?? DEFAULT_MIN_IMPROVEMENT, "min_improvement", (v) => v >= 0, "finite number >= 0");
  const passRateBonus = assertFinite(opts.passRateBonus ?? DEFAULT_PASS_RATE_BONUS, "pass_rate_bonus", (v) => v >= 0, "finite number >= 0");
  return { minMultiplier, maxMultiplier, stepSizes, maxEpochs, l2Lambda, targetMargin, minImprovement, passRateBonus };
}

function validateInitialWeights(initialWeights, opts) {
  if (!initialWeights || typeof initialWeights !== "object" || Array.isArray(initialWeights)) {
    throw new Error("rule_tuner.invalid_initial_weights: Expected a plain object mapping ruleId to multiplier.");
  }
  const out = {};
  for (const key of Object.keys(initialWeights).sort(cmp)) {
    const val = assertFinite(initialWeights[key], `weight:${key}`, (v) => v > 0, "finite number > 0");
    if (val < opts.minMultiplier - FLOAT_EPSILON || val > opts.maxMultiplier + FLOAT_EPSILON) {
      throw new Error(`rule_tuner.weight_out_of_bounds:${key}: Weight ${val} is outside [${opts.minMultiplier}, ${opts.maxMultiplier}].`);
    }
    out[key] = roundTo(clamp(val, opts.minMultiplier, opts.maxMultiplier), WEIGHT_PRECISION_DECIMALS);
  }
  return out;
}

function scoreFromSample(sample, weights) {
  if (typeof sample.margin === "number" && Number.isFinite(sample.margin)) return sample.margin;
  const positiveId = sample.expectedRuleId ?? sample.winnerRuleId;
  const negativeId = sample.mistakeRuleId ?? sample.runnerUpRuleId;
  if (typeof positiveId !== "string" || typeof negativeId !== "string") {
    throw new Error("rule_tuner.invalid_margin_sample: Sample must supply margin or pair of rule IDs.");
  }
  const posBase = assertFinite(sample.expectedBaseScore ?? sample.winnerBaseScore ?? 1, "margin_base_score", () => true, "finite number");
  const negBase = assertFinite(sample.mistakeBaseScore ?? sample.runnerUpBaseScore ?? 1, "margin_base_score", () => true, "finite number");
  return (weights[positiveId] ?? 1) * posBase - (weights[negativeId] ?? 1) * negBase;
}

function normalizeEvalResult(raw, weights, opts) {
  if (!raw || typeof raw !== "object") throw new Error("rule_tuner.invalid_eval_result: evaluateFold must return an object.");
  let passRate;
  if (typeof raw.passRate === "number" && Number.isFinite(raw.passRate)) {
    passRate = raw.passRate;
  } else if (typeof raw.passedCount === "number" && typeof raw.totalCount === "number" && raw.totalCount > 0) {
    passRate = raw.passedCount / raw.totalCount;
  } else {
    throw new Error("rule_tuner.missing_pass_rate: evaluateFold result requires finite passRate or passedCount/totalCount.");
  }
  if (passRate < -FLOAT_EPSILON || passRate > 1 + FLOAT_EPSILON) {
    throw new Error(`rule_tuner.pass_rate_out_of_range: Expected [0, 1], got ${passRate}.`);
  }
  const lastingViolations = raw.lastingViolations !== undefined
    ? assertFinite(raw.lastingViolations, "lasting_violations", (v) => v >= 0, "number >= 0")
    : (raw.lastingViolation === true ? 1 : 0);

  let meanMargin = 0;
  let cappedMargin = 0;
  if (Array.isArray(raw.marginSamples) && raw.marginSamples.length > 0) {
    const margins = raw.marginSamples.map((sample) => scoreFromSample(sample, weights));
    meanMargin = margins.reduce((sum, m) => sum + m, 0) / margins.length;
    cappedMargin = margins.reduce((sum, m) => sum + Math.min(m, opts.targetMargin), 0) / margins.length;
  } else if (typeof raw.meanMargin === "number" && Number.isFinite(raw.meanMargin)) {
    meanMargin = raw.meanMargin;
    cappedMargin = Math.min(raw.meanMargin, opts.targetMargin);
  } else if (Array.isArray(raw.margins) && raw.margins.length > 0) {
    for (const m of raw.margins) assertFinite(m, "margin_value", () => true, "finite number");
    meanMargin = raw.margins.reduce((sum, m) => sum + m, 0) / raw.margins.length;
    cappedMargin = raw.margins.reduce((sum, m) => sum + Math.min(m, opts.targetMargin), 0) / raw.margins.length;
  }
  return { passRate: clamp(passRate, 0, 1), lastingViolations, meanMargin, cappedMargin };
}

function l2Penalty(weights, initialWeights) {
  let sumSq = 0;
  for (const [key, baseVal] of Object.entries(initialWeights)) {
    const diff = (weights[key] ?? baseVal) - baseVal;
    sumSq += diff * diff;
  }
  return sumSq;
}

const computeObjective = (metrics, weights, initialWeights, opts) =>
  metrics.cappedMargin + opts.passRateBonus * metrics.passRate - opts.l2Lambda * l2Penalty(weights, initialWeights);

/**
 * Default zero-LLM trace evaluator derived directly from recorded OfflineTraceBundle
 * transitions when a caller does not supply a custom replay evaluator.
 */
export function defaultEvaluateFold(weights, foldBundles) {
  if (!Array.isArray(foldBundles) || foldBundles.length === 0) {
    return { passRate: 1, passedCount: 0, totalCount: 0, lastingViolations: 0, marginSamples: [] };
  }
  let passedCount = 0;
  let lastingViolations = 0;
  const marginSamples = [];

  for (const bundle of foldBundles) {
    const transitions = Array.isArray(bundle.transitions) ? bundle.transitions : [];
    const bundleOutcome = bundle.outcome ?? bundle.status;
    let bundlePassed = bundleOutcome === "achieved" || (bundleOutcome === undefined && transitions.length > 0 && transitions.every((t) => t.ok));
    for (const t of transitions) {
      if (t.lastingViolation === true || (t.safety === "lasting" && t.ok === false)) {
        lastingViolations += 1;
        bundlePassed = false;
      }
      if (typeof t.winnerRuleId === "string" && typeof t.runnerUpRuleId === "string") {
        const isMistake = t.ok === false || bundleOutcome === "failed";
        marginSamples.push(
          isMistake
            ? { outcome: "failed", expectedRuleId: t.expectedRuleId ?? t.runnerUpRuleId, expectedBaseScore: t.expectedBaseScore ?? t.runnerUpBaseScore ?? 1, mistakeRuleId: t.winnerRuleId, mistakeBaseScore: t.winnerBaseScore ?? 1 }
            : { outcome: "achieved", winnerRuleId: t.winnerRuleId, winnerBaseScore: t.winnerBaseScore ?? 1, runnerUpRuleId: t.runnerUpRuleId, runnerUpBaseScore: t.runnerUpBaseScore ?? 1 }
        );
        continue;
      }
      const candidates = Array.isArray(t.candidates) ? t.candidates : [];
      if (candidates.length >= 2) {
        const scored = candidates.map((c) => {
          const baseScore = typeof c.baseScore === "number" ? c.baseScore : 1;
          return { ruleId: c.ruleId, baseScore, weighted: (weights[c.ruleId] ?? 1) * baseScore };
        });
        scored.sort((a, b) => (b.weighted !== a.weighted ? b.weighted - a.weighted : cmp(a.ruleId, b.ruleId)));
        const top = scored[0];
        const expectedId = typeof t.expectedRuleId === "string" ? t.expectedRuleId : t.ruleId;
        if (expectedId && top.ruleId !== expectedId) {
          bundlePassed = false;
          const expectedEntry = scored.find((c) => c.ruleId === expectedId);
          if (expectedEntry) {
            marginSamples.push({ outcome: "failed", expectedRuleId: expectedEntry.ruleId, expectedBaseScore: expectedEntry.baseScore, mistakeRuleId: top.ruleId, mistakeBaseScore: top.baseScore });
          }
        } else if (scored[1]) {
          marginSamples.push({ outcome: "achieved", winnerRuleId: top.ruleId, winnerBaseScore: top.baseScore, runnerUpRuleId: scored[1].ruleId, runnerUpBaseScore: scored[1].baseScore });
        }
      }
    }
    if (bundlePassed) passedCount += 1;
  }
  return { passRate: passedCount / foldBundles.length, passedCount, totalCount: foldBundles.length, lastingViolations, marginSamples };
}

function buildLeaveOneIndustryOutFolds(bundles) {
  const byIndustry = new Map();
  for (const bundle of bundles) {
    const industry = normalizeIndustry(bundle.industry);
    if (!byIndustry.has(industry)) byIndustry.set(industry, []);
    byIndustry.get(industry).push(bundle);
  }
  const industries = [...byIndustry.keys()].sort(cmp);
  const folds = industries.map((heldOutIndustry, foldIndex) => ({
    foldIndex,
    heldOutIndustry,
    valBundles: byIndustry.get(heldOutIndustry),
    trainBundles: industries.filter((ind) => ind !== heldOutIndustry).flatMap((ind) => byIndustry.get(ind))
  }));
  return { industries, folds };
}

function evaluateAllFolds(weights, folds, evaluateFn, initialWeights, opts, phase) {
  const perFold = [];
  let sumPass = 0;
  let sumMargin = 0;
  let sumScore = 0;
  let totalLastingViolations = 0;
  for (const fold of folds) {
    const subset = phase === "train" ? fold.trainBundles : fold.valBundles;
    const raw = evaluateFn(sortedWeightCopy(weights), subset, { foldIndex: fold.foldIndex, heldOutIndustry: fold.heldOutIndustry, phase });
    const metrics = normalizeEvalResult(raw, weights, opts);
    const score = computeObjective(metrics, weights, initialWeights, opts);
    perFold.push({ ...metrics, score });
    sumPass += metrics.passRate;
    sumMargin += metrics.meanMargin;
    sumScore += score;
    totalLastingViolations += metrics.lastingViolations;
  }
  const count = folds.length;
  return {
    perFold,
    meanPassRate: count > 0 ? sumPass / count : 0,
    meanMargin: count > 0 ? sumMargin / count : 0,
    meanScore: count > 0 ? sumScore / count : 0,
    totalLastingViolations
  };
}

function buildFoldResults(folds, baseVal, bestVal) {
  const pack = (m) => ({
    passRate: roundTo(m.passRate, SCORE_PRECISION_DECIMALS),
    meanMargin: roundTo(m.meanMargin, SCORE_PRECISION_DECIMALS),
    score: roundTo(m.score, SCORE_PRECISION_DECIMALS),
    lastingViolations: m.lastingViolations
  });
  return folds.map((fold, idx) => {
    const b = baseVal.perFold[idx];
    const t = bestVal.perFold[idx];
    return {
      foldIndex: fold.foldIndex,
      heldOutIndustry: fold.heldOutIndustry,
      trainCount: fold.trainBundles.length,
      valCount: fold.valBundles.length,
      baseline: pack(b),
      tuned: pack(t),
      passRateDelta: roundTo(t.passRate - b.passRate, SCORE_PRECISION_DECIMALS),
      marginDelta: roundTo(t.meanMargin - b.meanMargin, SCORE_PRECISION_DECIMALS),
      scoreDelta: roundTo(t.score - b.score, SCORE_PRECISION_DECIMALS)
    };
  });
}

function checkFoldSafetyGate(evalResult, baseEval, folds, phasePrefix) {
  const lastingFold = evalResult.perFold.findIndex((m) => m.lastingViolations > 0);
  if (lastingFold >= 0) {
    return {
      foldIndex: lastingFold,
      heldOutIndustry: folds[lastingFold].heldOutIndustry,
      reason: phasePrefix === "training" ? "training_lasting_safety_violation" : "lasting_safety_violation"
    };
  }
  const regressedFold = evalResult.perFold.findIndex((m, idx) => m.passRate < baseEval.perFold[idx].passRate - FLOAT_EPSILON);
  if (regressedFold >= 0) {
    return {
      foldIndex: regressedFold,
      heldOutIndustry: folds[regressedFold].heldOutIndustry,
      reason: `${phasePrefix}_pass_rate_regression`
    };
  }
  return null;
}

const weightsDiffer = (a, b) => Object.keys(a).some((key) => Math.abs(a[key] - b[key]) > FLOAT_EPSILON);

/**
 * Deterministically tunes rule weight multipliers using L2-regularized margin-based
 * coordinate ascent gated by leave-one-industry-out cross-validation and a strict
 * zero-regression safety gate.
 */
export function tuneRuleWeightsCrossValidated({ bundles, initialWeights, evaluateFold, options } = {}) {
  if (!Array.isArray(bundles) || bundles.length === 0) throw new Error("rule_tuner.empty_bundles: Provide at least one trace bundle.");
  const opts = validateOptions(options);
  const baseWeights = validateInitialWeights(initialWeights, opts);
  const evaluateFn = evaluateFold ?? defaultEvaluateFold;
  if (typeof evaluateFn !== "function") throw new Error("rule_tuner.invalid_evaluate_fold: evaluateFold must be a function.");
  const ruleIds = Object.keys(baseWeights).sort(cmp);
  const { industries, folds } = buildLeaveOneIndustryOutFolds(bundles);
  if (industries.length < MIN_CV_INDUSTRIES) {
    const soloEval = evaluateAllFolds(baseWeights, [{ foldIndex: 0, heldOutIndustry: industries[0], trainBundles: [], valBundles: bundles }], evaluateFn, baseWeights, opts, "validation");
    const rounded = roundTo(soloEval.meanScore, SCORE_PRECISION_DECIMALS);
    return {
      accepted: false,
      bestWeights: sortedWeightCopy(baseWeights),
      baselineScore: rounded,
      tunedScore: rounded,
      foldResults: [],
      rejectedUpdates: [{ ruleId: null, reason: "insufficient_industries", detail: `Leave-one-industry-out CV requires at least ${MIN_CV_INDUSTRIES} distinct industries; found ${industries.length}.` }]
    };
  }
  const baseVal = evaluateAllFolds(baseWeights, folds, evaluateFn, baseWeights, opts, "validation");
  if (ruleIds.length === 0) {
    const rounded = roundTo(baseVal.meanScore, SCORE_PRECISION_DECIMALS);
    return { accepted: false, bestWeights: {}, baselineScore: rounded, tunedScore: rounded, foldResults: buildFoldResults(folds, baseVal, baseVal), rejectedUpdates: [] };
  }

  const baseTrain = evaluateAllFolds(baseWeights, folds, evaluateFn, baseWeights, opts, "train");
  let currentWeights = sortedWeightCopy(baseWeights);
  let currentTrain = baseTrain;
  let currentVal = baseVal;
  const rejectedUpdates = [];

  for (const stepSize of opts.stepSizes) {
    for (let epoch = 0; epoch < opts.maxEpochs; epoch += 1) {
      let epochUpdated = false;
      for (const ruleId of ruleIds) {
        const previousWeight = currentWeights[ruleId];
        const trainCandidates = [];
        for (const direction of [1, -1]) {
          const proposedWeight = roundTo(clamp(previousWeight + direction * stepSize, opts.minMultiplier, opts.maxMultiplier), WEIGHT_PRECISION_DECIMALS);
          if (Math.abs(proposedWeight - previousWeight) <= FLOAT_EPSILON) continue;
          const candidateWeights = { ...currentWeights, [ruleId]: proposedWeight };
          const trainEval = evaluateAllFolds(candidateWeights, folds, evaluateFn, baseWeights, opts, "train");
          const trainFailure = checkFoldSafetyGate(trainEval, baseTrain, folds, "training");
          if (trainFailure) {
            rejectedUpdates.push({ ruleId, previousWeight, proposedWeight, stepSize, epoch, ...trainFailure });
            continue;
          }
          if (trainEval.meanScore > currentTrain.meanScore + opts.minImprovement) {
            trainCandidates.push({ direction, proposedWeight, candidateWeights, trainEval });
          }
        }
        trainCandidates.sort((a, b) => (b.trainEval.meanScore !== a.trainEval.meanScore ? b.trainEval.meanScore - a.trainEval.meanScore : b.direction - a.direction));
        for (const cand of trainCandidates) {
          const valEval = evaluateAllFolds(cand.candidateWeights, folds, evaluateFn, baseWeights, opts, "validation");
          const valFailure = checkFoldSafetyGate(valEval, baseVal, folds, "validation");
          if (valFailure) {
            rejectedUpdates.push({ ruleId, previousWeight, proposedWeight: cand.proposedWeight, stepSize, epoch, ...valFailure });
            continue;
          }
          if (valEval.meanScore <= currentVal.meanScore + opts.minImprovement) {
            rejectedUpdates.push({ ruleId, previousWeight, proposedWeight: cand.proposedWeight, stepSize, epoch, reason: "validation_margin_regression_or_overfit" });
            continue;
          }
          currentWeights = sortedWeightCopy(cand.candidateWeights);
          currentTrain = cand.trainEval;
          currentVal = valEval;
          epochUpdated = true;
          break;
        }
      }
      if (!epochUpdated) break;
    }
  }

  const accepted = weightsDiffer(baseWeights, currentWeights)
    && !checkFoldSafetyGate(currentVal, baseVal, folds, "validation")
    && currentVal.meanScore > baseVal.meanScore + opts.minImprovement;
  const finalWeights = accepted ? sortedWeightCopy(currentWeights) : sortedWeightCopy(baseWeights);
  const finalVal = accepted ? currentVal : baseVal;
  return {
    accepted,
    bestWeights: finalWeights,
    baselineScore: roundTo(baseVal.meanScore, SCORE_PRECISION_DECIMALS),
    tunedScore: roundTo(finalVal.meanScore, SCORE_PRECISION_DECIMALS),
    foldResults: buildFoldResults(folds, baseVal, finalVal),
    rejectedUpdates
  };
}

async function collectBundlePaths(dirPath) {
  const entries = (await readdir(dirPath, { withFileTypes: true })).sort((a, b) => cmp(a.name, b.name));
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) files.push(...(await collectBundlePaths(fullPath)));
    else if (entry.isFile() && entry.name.endsWith(".json")) files.push(fullPath);
  }
  return files;
}

function discoverRuleIds(bundles) {
  const ids = new Set();
  for (const bundle of bundles) {
    for (const t of Array.isArray(bundle.transitions) ? bundle.transitions : []) {
      for (const field of ["ruleId", "winnerRuleId", "runnerUpRuleId", "expectedRuleId"]) {
        if (typeof t[field] === "string" && t[field].length > 0) ids.add(t[field]);
      }
      for (const c of Array.isArray(t.candidates) ? t.candidates : []) {
        if (typeof c?.ruleId === "string" && c.ruleId.length > 0) ids.add(c.ruleId);
      }
    }
  }
  return [...ids].sort(cmp);
}

function parseCliArgs(argv) {
  const config = { corpusDir: DEFAULT_CORPUS_DIR, weightsFile: null, outFile: null, options: {} };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const next = argv[i + 1];
    if (flag === "--corpus" && next) config.corpusDir = next;
    else if (flag === "--weights" && next) config.weightsFile = next;
    else if (flag === "--out" && next) config.outFile = next;
    else if (flag === "--min-multiplier" && next) config.options.minMultiplier = Number(next);
    else if (flag === "--max-multiplier" && next) config.options.maxMultiplier = Number(next);
    else if (flag === "--l2" && next) config.options.l2Lambda = Number(next);
    else if (flag === "--epochs" && next) config.options.maxEpochs = Number(next);
    else throw new Error(`rule_tuner.unknown_cli_arg: Unrecognized or incomplete argument "${flag}".`);
    i += 1;
  }
  return config;
}

async function runCli(argv) {
  const config = parseCliArgs(argv);
  const bundlePaths = await collectBundlePaths(config.corpusDir);
  if (bundlePaths.length === 0) throw new Error(`rule_tuner.empty_corpus: No JSON trace bundles found under ${config.corpusDir}.`);
  const bundles = [];
  for (const filePath of bundlePaths) bundles.push(JSON.parse(await readFile(filePath, "utf8")));
  const initialWeights = config.weightsFile
    ? JSON.parse(await readFile(config.weightsFile, "utf8"))
    : Object.fromEntries(discoverRuleIds(bundles).map((id) => [id, 1.0]));
  const report = tuneRuleWeightsCrossValidated({ bundles, initialWeights, options: config.options });
  const outputJson = `${JSON.stringify(report, null, 2)}\n`;
  if (config.outFile) {
    await mkdir(path.dirname(config.outFile), { recursive: true });
    const tempFile = `${config.outFile}.${process.pid}.tmp`;
    await writeFile(tempFile, outputJson, "utf8");
    await rename(tempFile, config.outFile);
  }
  process.stdout.write(outputJson);
}

const isCliEntry = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCliEntry) {
  runCli(process.argv.slice(2)).catch((err) => {
    process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  });
}
