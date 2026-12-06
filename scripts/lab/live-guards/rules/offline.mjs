// Rule `offline`: a live run starts and finishes only with recordings and the offline engine on.
//
// The user's rule (2026-11-30): both are on by default, a person may turn either off, and "ALL test runs
// that we do live will use it". There is no override file: a live run with either off measures a path the
// product is not meant to take, so the only remedy is to leave it on.
//
// When a FluxNode run result (`state.result`) is supplied, this reads `result.settings` (falling back to
// `result.offline.settings` only when `result.settings` is absent on older fixtures) and refuses if any
// layer turned either setting off.

import { describeResultOfflineSettings } from "../result-settings.mjs";

const NAMES = { recordings: "recordings", offlineEngine: "the offline engine" };

/** @param {import("./guard-state.mjs").GuardState} state */
export function checkOfflineSettings(state) {
  const settings = state.result !== undefined
    ? describeResultOfflineSettings(state.result)
    : state.settings;
  if (!settings) return null;
  const off = Object.entries(settings).filter(([name, reading]) => name in NAMES && reading?.value !== true);
  if (off.length === 0) return null;
  const why = off.map(([name, reading]) => `${NAMES[name]} would be off for this run (set by ${reading.setBy}${reading.source ? `: ${reading.source}` : ""})`).join("; ");
  return {
    rule: "offline", overridable: false,
    why: `a live run uses recordings and the offline engine, and ${why}`,
    remedy: "Remove the flag or value that turns it off and run again. Both settings are on by default; a live run never runs with either off.",
  };
}
