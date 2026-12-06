/** Extracts the rendered view/page string shown to the model from either an environment result (`view`) or a legacy packet. */
export function shownPageText(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const entry = value as Record<string, unknown>;
  if (typeof entry.view === "string") return entry.view;
  if (typeof entry.page === "string") return entry.page;
  if (typeof entry.text === "string") return entry.text;
  if (typeof entry.content === "string") return entry.content;
  if (Array.isArray(entry.lines) && entry.lines.every((line) => typeof line === "string")) return entry.lines.join("\n");
  const pageView = typeof entry.pageView === "object" && entry.pageView !== null && !Array.isArray(entry.pageView) ? entry.pageView as Record<string, unknown> : undefined;
  return typeof pageView?.whole === "string" ? pageView.whole : undefined;
}
