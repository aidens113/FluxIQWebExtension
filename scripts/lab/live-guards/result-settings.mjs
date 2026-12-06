// Reads `recordings` and `offlineEngine` from a FluxNode run result's provenance
// (`result.settings`, settings plan E4/E9), falling back to `result.offline.settings`
// only when `result.settings` is absent on older fixtures.

/**
 * @typedef {{ value?: unknown, setBy?: string, from?: string, applied?: { value?: unknown, why?: string } }} ReportedEntry
 * @typedef {{ settings?: Record<string, ReportedEntry | undefined>, offline?: { settings?: Record<string, ReportedEntry | undefined> } }} RunResultWithSettings
 */

/**
 * @param {RunResultWithSettings | null | undefined} result
 * @returns {Record<"recordings" | "offlineEngine", import("./launch-settings.mjs").SettingReading> | null}
 */
export function describeResultOfflineSettings(result) {
  if (result === null || typeof result !== "object") return null;
  const raw = result.settings !== undefined ? result.settings : result.offline?.settings;
  if (raw === null || typeof raw !== "object") return null;
  const read = (key) => {
    const entry = raw[key];
    if (entry === null || typeof entry !== "object") return { value: true, setBy: "default", source: null };
    const effective = entry.applied !== undefined && entry.applied !== null && typeof entry.applied === "object" && "value" in entry.applied
      ? entry.applied.value
      : entry.value;
    return {
      value: effective === true,
      setBy: typeof entry.setBy === "string" && entry.setBy.length > 0 ? entry.setBy : "unknown",
      source: typeof entry.from === "string" && entry.from.length > 0 ? entry.from : null,
    };
  };
  return { recordings: read("recordings"), offlineEngine: read("offlineEngine") };
}
