export function percentile(values, p) {
  if (!values || values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
}

export function countViewNodes(view) {
  let total = 0;
  let listCount = 0;
  let nextPageControlCount = 0;
  let actionNodeCount = 0;
  const actionHistogram = {};
  const kindHistogram = {};
  const visit = (nodes) => {
    for (const node of nodes ?? []) {
      total += 1;
      const kind = typeof node.attributes?.kind === "string" ? node.attributes.kind : "(none)";
      kindHistogram[kind] = (kindHistogram[kind] ?? 0) + 1;
      const acts = Array.isArray(node.actions) ? node.actions : [];
      if (acts.length > 0) actionNodeCount += 1;
      if (acts.includes("read_list")) listCount += 1;
      if (acts.includes("next_page")) nextPageControlCount += 1;
      for (const act of acts) actionHistogram[act] = (actionHistogram[act] ?? 0) + 1;
      if (Array.isArray(node.children)) visit(node.children);
    }
  };
  visit(view?.nodes);
  return { total, listCount, nextPageControlCount, actionNodeCount, actionHistogram, kindHistogram };
}

export function sampleViewNodes(view, limit = 8) {
  const samples = [];
  const prioritized = [];
  const fallback = [];
  const visit = (nodes) => {
    for (const node of nodes ?? []) {
      const attrs = node.attributes ?? {};
      const acts = Array.isArray(node.actions) ? node.actions : [];
      const compactAttrs = {};
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined) continue;
        compactAttrs[k] = typeof v === "string" ? v.slice(0, 80) : v;
      }
      const entry = {
        ref: node.ref,
        attributes: compactAttrs,
        actions: acts,
        ...(node.hidden ? { hidden: true } : {}),
        ...(Array.isArray(node.children) ? { childCount: node.children.length } : {})
      };
      if (
        acts.includes("read_list") ||
        acts.includes("next_page") ||
        attrs.kind === "input" ||
        attrs.kind === "searchbox" ||
        attrs.kind === "select" ||
        attrs.kind === "combobox" ||
        attrs.layer ||
        attrs.modal
      ) {
        prioritized.push(entry);
      } else if (acts.length > 0 || attrs.kind === "h1" || attrs.kind === "table") {
        fallback.push(entry);
      }
      if (Array.isArray(node.children)) visit(node.children);
    }
  };
  visit(view?.nodes);
  for (const item of [...prioritized, ...fallback]) {
    if (samples.length >= limit) break;
    samples.push(item);
  }
  return samples;
}

export function findNodeLabel(view, ref) {
  if (!view || !ref) return undefined;
  const stack = [...(view.nodes ?? [])];
  while (stack.length > 0) {
    const node = stack.pop();
    if (node.ref === ref) {
      const a = node.attributes ?? {};
      const raw = a.text ?? a.name ?? a.placeholder ?? a.title ?? a.kind;
      return typeof raw === "string" ? raw.trim().replace(/\s+/g, " ").slice(0, 80) : undefined;
    }
    if (Array.isArray(node.children)) stack.push(...node.children);
  }
  return undefined;
}

export function extractRowsAndColumns(dataPayloads) {
  const allRows = [];
  const columnSet = new Set();
  for (const payload of dataPayloads ?? []) {
    if (!payload || typeof payload !== "object") continue;
    if (Array.isArray(payload.columns)) {
      for (const col of payload.columns) {
        if (typeof col === "string") columnSet.add(col);
        else if (col && typeof col.key === "string") columnSet.add(col.key);
      }
    }
    if (Array.isArray(payload.rows)) {
      for (const row of payload.rows) {
        if (row && typeof row === "object") {
          allRows.push(row);
          for (const k of Object.keys(row)) columnSet.add(k);
        }
      }
    }
  }
  return {
    rowCount: allRows.length,
    columns: [...columnSet],
    sampleRows: allRows.slice(0, 2)
  };
}

export function classifyFailureStage(report) {
  if (report.status === "captcha_blocked") return "captcha_blocked";
  if (report.status === "navigation_failed") return "navigation";
  if (report.status === "achieved") return null;
  if (report.goalCompile?.status === "failed") return "goal_compile";
  const offlineFailed =
    report.attempt1?.endingCode === "offline_engine_failed" || report.attempt1?.offline?.verdict === "Some recordings failed.";
  if (offlineFailed) return "offline_verify";
  if (report.attempt1?.actionsDispatched?.some((a) => !a.ok && a.error?.includes("captcha_blocked"))) return "captcha_blocked_mid_run";
  if (report.attempt1?.actionsDispatched?.some((a) => !a.ok)) return "action_dispatch";
  if (report.attempt1?.status === "waiting_for_person") {
    const wf = String(report.attempt1?.waitingFor ?? "");
    if (/knowledge gap|no eligible rule|cycle|precondition/iu.test(wf)) return "symbolic_knowledge_gap";
    return "waiting_for_person";
  }
  if (report.attempt1?.status === "stopped") return "timeout_or_stop";
  return "symbolic_run_failed";
}

export function summarizeRunResult(result, events, tracker, wallMs) {
  const extracted = extractRowsAndColumns(tracker.dataPayloads);
  return {
    status: result?.status ?? "unknown",
    endingCode: result?.endingCode ?? null,
    endingCause: result?.endingCause ?? null,
    path: result?.path ?? null,
    verdict: result?.verdict ?? null,
    cost: result?.cost ?? { calls: 0, tokens: 0, usd: 0 },
    offline: result?.offline ?? null,
    waitingFor: result?.waitingFor ?? null,
    wallMs: Number(wallMs.toFixed(2)),
    stepsEventsCount: events.filter((e) => e.type === "step").length,
    stepDecisionCount: tracker.stepDurationsMs.length,
    symbolicStepP50Ms: percentile(tracker.stepDurationsMs, 50),
    symbolicStepP95Ms: percentile(tracker.stepDurationsMs, 95),
    actionsDispatched: tracker.actionsDispatched,
    viewsCaptured: tracker.viewsCaptured,
    extracted,
    engineLogs: tracker.engineLogs
  };
}

export function summarizeSuite(reports, fxkmStats, extManifest, flowStoreInfo) {
  const statusCounts = {};
  const failureStageCounts = {};
  const goalCompileCounts = {};
  const allStepDurations = [];
  let llmCallsTotal = 0;
  let totalExtractedRows = 0;
  let offlineVerifiedCount = 0;
  let offlineFailedCount = 0;
  let replayAchievedCount = 0;
  let replayAttemptedCount = 0;

  for (const r of reports) {
    statusCounts[r.status] = (statusCounts[r.status] ?? 0) + 1;
    const stage = r.failureStage ?? "passed";
    failureStageCounts[stage] = (failureStageCounts[stage] ?? 0) + 1;
    const gc = r.goalCompile?.status ?? "not_started";
    goalCompileCounts[gc] = (goalCompileCounts[gc] ?? 0) + 1;
    if (r.attempt1) {
      llmCallsTotal += r.attempt1.cost?.calls ?? 0;
      totalExtractedRows += r.attempt1.extracted?.rowCount ?? 0;
      if (r.attempt1.offline?.ran === true && r.attempt1.offline?.failed === 0 && r.attempt1.offline?.passed > 0) {
        offlineVerifiedCount += 1;
      }
      if (r.attempt1.offline?.ran === true && r.attempt1.offline?.failed > 0) offlineFailedCount += 1;
    }
    if (r.attempt2Replay && r.attempt2Replay.status !== "skipped") {
      replayAttemptedCount += 1;
      if (r.attempt2Replay.status === "achieved" && r.attempt2Replay.path === "replayed") replayAchievedCount += 1;
    }
    if (Array.isArray(r._rawStepDurationsMs)) allStepDurations.push(...r._rawStepDurationsMs);
  }

  const totalTasks = reports.length;
  const achieved = statusCounts.achieved ?? 0;
  const captchaBlocked = statusCounts.captcha_blocked ?? 0;
  const testableTasks = Math.max(0, totalTasks - captchaBlocked);
  const testableAchievedRate = testableTasks > 0 ? Number((achieved / testableTasks).toFixed(4)) : null;

  return {
    totalTasks,
    testableTasks,
    achieved,
    testableAchievedRate,
    captchaBlocked,
    failed: statusCounts.failed ?? 0,
    waitingForPerson: statusCounts.waiting_for_person ?? 0,
    statusCounts,
    failureStageCounts,
    goalCompileCounts,
    llmCallsTotal,
    totalExtractedRows,
    offlineVerifiedCount,
    offlineFailedCount,
    replayAttemptedCount,
    replayAchievedCount,
    symbolicStepP50Ms: percentile(allStepDurations, 50),
    symbolicStepP95Ms: percentile(allStepDurations, 95),
    extension: extManifest,
    fxkm: fxkmStats,
    flowStore: flowStoreInfo
  };
}
