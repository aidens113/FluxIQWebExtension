/** The settings a run reports having used (`result.offline.settings`), when it reports them. */
type ReportedSettings = { offline?: { settings: { recordings: { value: boolean; setBy: string }; offlineEngine: { value: boolean; setBy: string } } } | undefined };

/**
 * A live Lab run's second check of the rule that a live run uses recordings and the offline engine: Core's own account of
 * the values a run used must say on. Returns the plain reason when it does not, and `null` when both are on or the run
 * reports no settings (the launch guard has already refused every switch the Lab side owns).
 */
export function offlineSettingsOffReason(result: ReportedSettings): string | null {
  const settings = result.offline?.settings;
  if (!settings) return null;
  const off = [
    ...(settings.recordings.value ? [] : [`recordings were off (set by ${settings.recordings.setBy})`]),
    ...(settings.offlineEngine.value ? [] : [`the offline engine was off (set by ${settings.offlineEngine.setBy})`]),
  ];
  return off.length ? `A live Lab run must use recordings and the offline engine, but ${off.join(" and ")}.` : null;
}
