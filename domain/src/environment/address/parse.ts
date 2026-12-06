/** Parses a web address against an optional base URL when it resolves to http or https with a host. */
export function parseHttpAddress(address: string, base?: URL): URL | undefined {
  const trimmed = address.trim();
  if (trimmed === "") return undefined;
  if (base === undefined) {
    if (!URL.canParse(trimmed)) return undefined;
    const url = new URL(trimmed);
    return (url.protocol === "http:" || url.protocol === "https:") && url.host !== "" ? url : undefined;
  }
  if (!URL.canParse(trimmed, base)) return undefined;
  const url = new URL(trimmed, base);
  return (url.protocol === "http:" || url.protocol === "https:") && url.host !== "" ? url : undefined;
}
