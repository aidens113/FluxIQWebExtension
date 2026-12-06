/** One reported setting entry on `result.settings` (or legacy `result.offline.settings`). */
type ReportedSettingEntry = {
  value?: unknown;
  setBy: string;
  from?: string | undefined;
  applied?: { value?: unknown; why?: string | undefined } | undefined;
};

/**
 * The settings a run reports having used: `result.settings` (settings plan, E4/E9),
 * falling back to `result.offline.settings` only when `result.settings` is absent on
 * older fixtures.
 */
type ReportedSettings = {
  settings?: Readonly<Record<string, ReportedSettingEntry | undefined>> | undefined;
  offline?: { settings?: { recordings?: ReportedSettingEntry | undefined; offlineEngine?: ReportedSettingEntry | undefined } | undefined } | undefined;
};

function effectiveValue(entry: ReportedSettingEntry): unknown {
  return entry.applied !== undefined && "value" in entry.applied ? entry.applied.value : entry.value;
}

function sourceLabel(entry: ReportedSettingEntry): string {
  return entry.from ? `${entry.setBy}: ${entry.from}` : entry.setBy;
}

/**
 * A live Lab run's second check of the rule that a live run uses recordings and the offline engine: Core's own account of
 * the values a run used (`result.settings`, falling back to `result.offline.settings` only when `result.settings` is absent)
 * must say on at every layer. Returns the plain reason when it does not, and `null` when both are on or the run reports no
 * settings (the launch guard has already refused every switch the Lab side owns).
 */
export function offlineSettingsOffReason(result: ReportedSettings): string | null {
  const settings = result.settings !== undefined ? result.settings : result.offline?.settings;
  if (!settings) return null;
  const off: string[] = [];
  if (settings.recordings !== undefined && effectiveValue(settings.recordings) !== true) {
    off.push(`recordings were off (set by ${sourceLabel(settings.recordings)})`);
  }
  if (settings.offlineEngine !== undefined && effectiveValue(settings.offlineEngine) !== true) {
    off.push(`the offline engine was off (set by ${sourceLabel(settings.offlineEngine)})`);
  }
  return off.length ? `A live Lab run must use recordings and the offline engine, but ${off.join(" and ")}.` : null;
}
