// Rule `offline`: a live run starts only with recordings and the offline engine on.
//
// The user's rule (2026-11-30): both are on by default, a person may turn either off, and "ALL test runs
// that we do live will use it". There is no override file: a live run with either off measures a path the
// product is not meant to take, so the only remedy is to leave it on.

/** @param {import("./guard-state.mjs").GuardState} state */
export function checkOfflineSettings(state) {
  const names = { recordings: "recordings", offlineEngine: "the offline engine" };
  const off = Object.entries(state.settings).filter(([, reading]) => !reading.value);
  if (off.length === 0) return null;
  const why = off.map(([name, reading]) => `${names[name]} would be off for this run (set by ${reading.setBy}${reading.source ? `: ${reading.source}` : ""})`).join("; ");
  return {
    rule: "offline", overridable: false,
    why: `a live run uses recordings and the offline engine, and ${why}`,
    remedy: "Remove the flag or value that turns it off and run again. Both settings are on by default; a live run never runs with either off.",
  };
}
