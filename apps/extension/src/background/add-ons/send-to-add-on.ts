// The one place FluxIQ sends to an add-on. A send that fails (uninstalled, disabled, no listener
// that wakes) is a result, not a throw.

export async function sendToAddOn(addOnId: string, message: unknown): Promise<{ delivered: true; reply: unknown } | { delivered: false }> {
  try {
    const reply: unknown = await chrome.runtime.sendMessage(addOnId, message);
    return { delivered: true, reply };
  } catch {
    return { delivered: false };
  }
}
