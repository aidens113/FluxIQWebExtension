/** The address, when it is a whole http or https one that names a host; otherwise nothing. */
export function httpAddress(address: string): URL | undefined {
  if (!URL.canParse(address)) return undefined;
  const url = new URL(address);
  return (url.protocol === "http:" || url.protocol === "https:") && url.host !== "" ? url : undefined;
}
