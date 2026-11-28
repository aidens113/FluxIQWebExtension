/** A display address only. Actions and replay retain the original in the private binding. */
export function webLlmShortAddress(address: string): string {
  if (/^(?:data|blob):/iu.test(address)) return "[image or binary address]";
  if (address.length <= 120) return address;
  try {
    const url = new URL(address);
    const path = `${url.origin}${url.pathname}`;
    return `${path.length > 120 ? `${path.slice(0, 100)}…` : path}${url.search || url.hash ? " [parameters retained privately]" : ""}`;
  } catch {
    return `${address.slice(0, 100)}… [full address retained privately]`;
  }
}
