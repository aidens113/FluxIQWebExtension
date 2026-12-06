// Each live-run rule refuses what it exists to refuse and admits the rest,
// and the override files let a run past only the rules that allow it.

import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { checkBalanceStop, checkBehindDev, checkOfflineSettings, describeLaunchSettings, describeResultOfflineSettings, checkPreviousDebug, checkRelaunchLoop, checkUnchangedRerun, evaluateLiveGuards, guardFiles } from "../index.mjs";

// Wednesday 2026-09-30 12:00 UTC, fixed, so no rule depends on when the suite runs.
const NOW = Date.UTC(2026, 8, 30, 12, 0, 0);
/** A UTC instant on 2026-09-30 (Wednesday) or, with `day`, another day of that week. */
const utc = (hour, minute = 0, day = 30) => Date.UTC(2026, 8, day, hour, minute, 0);
const at = (msAgo) => new Date(NOW - msAgo).toISOString();
const MINUTE = 60_000;

/** A checkout whose HEAD contains its local dev. */
const level = (root) => ({ root, head: "a".repeat(40), dev: "a".repeat(40), contains: true, lacking: 0, error: null });

function state(overrides = {}) {
  return {
    now: NOW,
    launch: { instance: "slot-1", task: "bigbox-retail/bigbox-retail-pickup-cart", authoringMode: "candidate" },
    stopBalance: null,
    settings: describeLaunchSettings([], {}),
    entries: [],
    fingerprint: "sha256:current",
    devAncestry: { repository: level("/web"), core: level("/core") },
    hasDebug: () => true,
    debugPath: (runId) => `debugs/${runId}.md`,
    files: guardFiles("/slots"),
    ...overrides,
  };
}

const finish = (fields) => ({ event: "finish", launchId: "launch-x", at: at(60 * MINUTE), instance: "slot-1", task: "bigbox-retail/bigbox-retail-pickup-cart", authoringMode: "candidate", runId: "run-a", verdict: "failed", totalEstimatedCostUsd: 0.1, balanceFailure: null, fingerprint: "sha256:current", exitCode: 1, ...fields });
const start = (msAgo, instance = "slot-1") => ({ event: "start", launchId: `launch-${msAgo}`, at: at(msAgo), pid: 1, instance, scenarioId: "bigbox-retail", task: "t", fingerprint: "f", repositoryRoot: "/r", runsDirectory: "/runs", overridden: [] });

test("balance: a STOP-balance file refuses every run, whatever override files exist", () => {
  assert.equal(checkBalanceStop(state()), null);
  const stopped = state({ stopBalance: "Run run-a ended on an empty balance at deepseek: Insufficient Balance.\nmore" });
  const refusal = checkBalanceStop(stopped);
  assert.equal(refusal.rule, "balance");
  assert.match(refusal.why, /Insufficient Balance\.$/u);
  assert.match(refusal.remedy, /STOP-balance by hand/u);
  assert.deepEqual(evaluateLiveGuards(stopped, new Set(["balance", "behind-dev", "loop", "debug", "unchanged"])).refusals.map((each) => each.rule), ["balance"]);
});

test("unchanged: a failed task is not rerun on the same source, but is after a change, after a pass, or for another task", () => {
  const failed = [finish({})];
  const refusal = checkUnchangedRerun(state({ entries: failed }));
  assert.equal(refusal.rule, "unchanged");
  assert.match(refusal.why, /run-a, which ended failed/u);
  assert.equal(checkUnchangedRerun(state({ entries: failed, fingerprint: "sha256:changed" })), null);
  assert.equal(checkUnchangedRerun(state({ entries: [finish({ verdict: "passed" })] })), null);
  assert.equal(checkUnchangedRerun(state({ entries: [finish({ verdict: "diagnosis_only" })] })), null, "a one-attempt diagnosis that answered right is no failure to refuse a rerun for");
  assert.equal(checkUnchangedRerun(state({ entries: [finish({ verdict: "needs_review" })] })), null, "a real-site run that ended and waits for a reviewer is no failure to refuse a rerun for");
  assert.equal(checkUnchangedRerun(state({ entries: [finish({ task: "other/task" })] })), null);
  assert.equal(checkUnchangedRerun(state({ entries: [finish({ instance: "slot-2" })] })), null);
  // Only the latest run of the task counts: a later pass clears an earlier failure.
  assert.equal(checkUnchangedRerun(state({ entries: [finish({ runId: "run-old" }), finish({ runId: "run-new", verdict: "passed", at: at(MINUTE) })] })), null);
  assert.deepEqual(evaluateLiveGuards(state({ entries: failed }), new Set(["unchanged"])).overridden, ["unchanged"]);
});

test("unchanged: only a run in the same authoring mode is compared, and an entry with no mode matches no launch", () => {
  // The A8 refusal: a failed project build does not stop a candidate build of the same task on the same source.
  const project = [finish({ authoringMode: "project" })];
  assert.equal(checkUnchangedRerun(state({ entries: project })), null);
  // The same mode on the same source still refuses, and says which mode.
  const refusal = checkUnchangedRerun(state({ entries: project, launch: { instance: "slot-1", task: "bigbox-retail/bigbox-retail-pickup-cart", authoringMode: "project" } }));
  assert.equal(refusal?.rule, "unchanged");
  assert.match(refusal.why, /in project mode as run-a, which ended failed/u);
  // A later run in another mode does not hide the last run in this one.
  const both = [finish({ runId: "run-candidate" }), finish({ runId: "run-project", authoringMode: "project", verdict: "passed", at: at(MINUTE) })];
  assert.match(checkUnchangedRerun(state({ entries: both }))?.why ?? "", /run-candidate, which ended failed/u);
  // History written before the mode was recorded carries none and matches nothing, in any mode.
  const { authoringMode: _mode, ...modeless } = finish({});
  for (const authoringMode of ["legacy", "candidate", "project"]) {
    assert.equal(checkUnchangedRerun(state({ entries: [modeless], launch: { instance: "slot-1", task: "bigbox-retail/bigbox-retail-pickup-cart", authoringMode } })), null, authoringMode);
  }
});

test("debug: the next live run waits for the previous run's debug file, in any task", () => {
  const entries = [finish({ runId: "run-undebugged", task: "other/task", verdict: "passed" })];
  const refusal = checkPreviousDebug(state({ entries, hasDebug: (runId) => runId !== "run-undebugged" }));
  assert.equal(refusal.rule, "debug");
  assert.match(refusal.why, /run-undebugged, has no debug file at debugs\/run-undebugged\.md/u);
  assert.equal(checkPreviousDebug(state({ entries, hasDebug: () => true })), null);
  // A launch that produced no run has nothing to debug.
  assert.equal(checkPreviousDebug(state({ entries: [finish({ runId: null })], hasDebug: () => false })), null);
  assert.equal(checkPreviousDebug(state({ entries: [finish({ instance: "slot-2" })], hasDebug: () => false })), null);
});

test("loop: a fourth start within 30 minutes on one instance is refused; older starts and other instances do not count", () => {
  const two = [start(5 * MINUTE), start(10 * MINUTE)];
  assert.equal(checkRelaunchLoop(state({ entries: two })), null);
  const three = [...two, start(29 * MINUTE)];
  const refusal = checkRelaunchLoop(state({ entries: three }));
  assert.equal(refusal.rule, "loop");
  assert.match(refusal.why, /already started 3 live runs/u);
  assert.match(refusal.remedy, new RegExp(new Date(NOW + MINUTE).toISOString().replace(/[.]/gu, "\\.")));
  assert.equal(checkRelaunchLoop(state({ entries: [...two, start(31 * MINUTE)] })), null);
  assert.equal(checkRelaunchLoop(state({ entries: [...two, start(1 * MINUTE, "slot-2")] })), null);
});

test("behind-dev: a checkout or Core whose HEAD lacks its dev is refused, naming each side; one git could not read is refused with git's reason", () => {
  assert.equal(checkBehindDev(state()), null);
  const behind = { ...level("/web"), head: "b".repeat(40), contains: false, lacking: 3 };
  const refusal = checkBehindDev(state({ devAncestry: { repository: behind, core: { ...level("/core"), root: "/core", error: "/core has no local dev branch (refs/heads/dev)", contains: false, head: null, dev: null, lacking: null } } }));
  assert.equal(refusal.rule, "behind-dev");
  assert.match(refusal.why, /this repository, \/web, is at bbbbbbb, which lacks 3 commit\(s\) of its local dev \(aaaaaaa\)/u);
  assert.match(refusal.why, /FluxIQ Core it builds against, \/core, could not be read: \/core has no local dev branch/u);
  assert.match(refusal.remedy, /In \/web and \/core, run `git merge dev`/u);
  assert.match(refusal.remedy, /OVERRIDE-behind-dev/u);
  assert.deepEqual(evaluateLiveGuards(state({ devAncestry: { repository: behind, core: level("/core") } }), new Set(["behind-dev"])).overridden, ["behind-dev"]);
});

test("evaluation reports every refusing rule, in order, so one refusal names them all", () => {
  const behind = { ...level("/web"), contains: false, lacking: 1 };
  const evaluated = evaluateLiveGuards(state({ stopBalance: "stopped", devAncestry: { repository: behind, core: level("/core") }, entries: [finish({}), start(1 * MINUTE), start(2 * MINUTE), start(3 * MINUTE)], hasDebug: () => false }), new Set());
  assert.deepEqual(evaluated.refusals.map((each) => each.rule), ["balance", "behind-dev", "loop", "debug", "unchanged"]);
});

test("offline: a live run is admitted with recordings and the offline engine on, and refused with either off, whatever override files exist", () => {
  assert.equal(checkOfflineSettings(state()), null);
  const refused = checkOfflineSettings(state({ settings: describeLaunchSettings(["run", "x", "--live-llm", "--offline-engine", "off"], {}) }));
  assert.equal(refused.rule, "offline");
  assert.equal(refused.overridable, false);
  assert.match(refused.why, /the offline engine would be off for this run \(set by client: --offline-engine\)/u);
  const both = checkOfflineSettings(state({ settings: describeLaunchSettings(["--no-tracing"], { FLUXIQ_OFFLINE_ENGINE: "0" }) }));
  assert.match(both.why, /recordings would be off.*the offline engine would be off/u);
  const result = evaluateLiveGuards(state({ settings: describeLaunchSettings(["--recordings", "false"], {}) }), new Set(["offline"]));
  assert.deepEqual(result.refusals.map((entry) => entry.rule), ["offline"]);
  assert.deepEqual(result.overridden, []);
});

test("offline: every place the Lab side could turn a setting off is read, including fluxiq.settings.json, and an unreadable value is not taken as on", () => {
  const on = describeLaunchSettings(["--recordings", "on", "--offline-engine", "true"], {});
  assert.deepEqual([on.recordings.value, on.offlineEngine.value], [true, true]);
  assert.equal(describeLaunchSettings([], { FLUXIQ_RECORDINGS: "0" }).recordings.setBy, "server");
  assert.equal(describeLaunchSettings(["--recordings"], {}).recordings.value, false);
  assert.equal(describeLaunchSettings(["--offline-engine", "maybe"], {}).offlineEngine.value, false);
  assert.equal(describeLaunchSettings(["--no-recordings"], {}).recordings.value, false);
  assert.equal(describeLaunchSettings(["--no-offline-engine"], {}).offlineEngine.value, false);

  const dir = mkdtempSync(path.join(os.tmpdir(), "live-guards-settings-file-"));
  try {
    const offFile = path.join(dir, "off.settings.json");
    const onFile = path.join(dir, "on.settings.json");
    writeFileSync(offFile, JSON.stringify({ version: 1, settings: { recordings: false, offlineEngine: true } }), "utf8");
    writeFileSync(onFile, JSON.stringify({ version: 1, settings: { budgetCeilingUsd: 0.25, server: { gatewayTrace: true } } }), "utf8");
    const fromEnv = describeLaunchSettings([], { FLUXIQ_SETTINGS_FILE: offFile });
    assert.deepEqual(fromEnv.recordings, { value: false, setBy: "server", source: offFile });
    assert.equal(fromEnv.offlineEngine.value, true);
    // --settings wins over FLUXIQ_SETTINGS_FILE, matching Core.
    const fromFlag = describeLaunchSettings(["--settings", onFile], { FLUXIQ_SETTINGS_FILE: offFile });
    assert.deepEqual([fromFlag.recordings.value, fromFlag.offlineEngine.value], [true, true]);
    // Missing or unreadable settings file fails closed.
    const missing = describeLaunchSettings([], { FLUXIQ_SETTINGS_FILE: path.join(dir, "missing.json") });
    assert.deepEqual([missing.recordings.value, missing.offlineEngine.value], [false, false]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("offline: run-result guard reads result.settings (falling back to result.offline.settings only when absent) and refuses any layer turning either off", () => {
  const on = { recordings: { value: true, setBy: "default" }, offlineEngine: { value: true, setBy: "default" } };
  assert.equal(checkOfflineSettings(state({ result: { settings: on } })), null);
  assert.equal(checkOfflineSettings(state({ result: {} })), null);

  for (const layer of ["default", "server", "workspace", "project", "client", "fluxnode", "run"]) {
    const refusal = checkOfflineSettings(state({
      result: {
        settings: {
          recordings: { value: true, setBy: "default" },
          offlineEngine: { value: false, setBy: layer, ...(layer === "server" ? { from: "fluxiq.settings.json" } : {}) },
        },
      },
    }));
    assert.equal(refusal?.rule, "offline");
    assert.equal(refusal?.overridable, false);
    assert.match(refusal.why, new RegExp(`the offline engine would be off for this run \\(set by ${layer}${layer === "server" ? ": fluxiq\\.settings\\.json" : ""}\\)`, "u"));
  }

  // result.settings takes precedence over result.offline.settings when present.
  assert.equal(checkOfflineSettings(state({ result: { settings: on, offline: { settings: { recordings: { value: false, setBy: "server" }, offlineEngine: { value: true, setBy: "default" } } } } })), null);
  const settingsWins = checkOfflineSettings(state({ result: { settings: { recordings: { value: false, setBy: "workspace" }, offlineEngine: { value: true, setBy: "default" } }, offline: { settings: on } } }));
  assert.match(settingsWins.why, /recordings would be off for this run \(set by workspace\)/u);

  // applied.value overrides raw value when Core's rule applied over it.
  const applied = describeResultOfflineSettings({ settings: { recordings: { value: true, setBy: "default", applied: { value: false, why: "overridden" } }, offlineEngine: { value: true, setBy: "default" } } });
  assert.equal(applied.recordings.value, false);

  // Fallback to result.offline.settings when result.settings is absent on older fixtures.
  const legacy = checkOfflineSettings(state({ result: { offline: { settings: { recordings: { value: false, setBy: "fluxnode" }, offlineEngine: { value: true, setBy: "default" } } } } }));
  assert.equal(legacy?.rule, "offline");
  assert.match(legacy.why, /recordings would be off for this run \(set by fluxnode\)/u);

  // Non-overridable even when OVERRIDE-offline exists.
  const evaluated = evaluateLiveGuards(state({ result: { settings: { recordings: { value: false, setBy: "client" }, offlineEngine: { value: true, setBy: "default" } } } }), new Set(["offline"]));
  assert.deepEqual(evaluated.refusals.map((entry) => entry.rule), ["offline"]);
  assert.deepEqual(evaluated.overridden, []);
});
