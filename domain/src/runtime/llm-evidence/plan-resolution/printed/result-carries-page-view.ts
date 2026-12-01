// Whether a tool result carries a page view, read the way `./printed-handles.ts`
// finds the element lines it publishes: on the result itself, or on the page a
// refusal hands back. `../target-packets.ts` uses it to count a refused call's
// handle as printed when the page handed back shows it on a line of its own
// (t1120).

/** Whether a tool result carries a page view, on itself or on the page a refusal hands back, as `./printed-handles.ts` reads one. */
export function webLlmResultCarriesPageView(result: unknown): boolean {
  if (typeof result !== "object" || result === null || Array.isArray(result)) return false;
  const record = result as Record<string, unknown>;
  if (Object.hasOwn(record, "pageView")) return true;
  return typeof record.page === "object" && record.page !== null && !Array.isArray(record.page) && webLlmResultCarriesPageView(record.page);
}
