import type { FluxIQ } from "@fluxiq/sdk";
import { connectLabSdk } from "./connect-lab-sdk.js";
import { panelSessionFetch } from "./panel-session-fetch.js";

/**
 * The Lab's SDK client over an authenticated panel session (`ExistingFluxIQControlClient`'s `origin` and
 * `sessionCookieValue()`), for a run on the isolated, persistent or existing Core the Lab started or was pointed at.
 */
export async function connectPanelSessionSdk(session: { origin: string; sessionCookieValue(): string }): Promise<FluxIQ> {
  return connectLabSdk({ url: session.origin, credential: { type: "panel-session" }, fetch: panelSessionFetch(session.origin, `fluxiq_session=${session.sessionCookieValue()}`) });
}
