/** The exact URL pathname: starts with a single `/` and holds no query (`?`) or fragment (`#`). */
export function webAutomationUrlPath(value: unknown): string | undefined {
  return typeof value === "string" && /^\/(?![/\\])[^?#]*$/u.test(value) ? value : undefined;
}
