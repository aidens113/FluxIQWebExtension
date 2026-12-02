import { FluxIQ } from "@fluxiq/sdk";
import { LAB_CLIENT_SETTINGS } from "./client-settings.js";

type Connect = NonNullable<Parameters<typeof FluxIQ.connect>[0]>;

/** The server a Lab run reaches: its address, how it proves who it is, and (for tests) the fetch to use. */
export type LabSdkTarget = { url: string; credential?: Connect["credential"]; fetch?: typeof fetch };

/**
 * The one door from the Lab into Core: an SDK client of whichever server the run uses, with the Lab's client settings
 * (recordings and the offline engine on). Every build and every replay goes through `run` on this client; the Lab
 * reaches no other entry into Core's build or run engine.
 */
export async function connectLabSdk(target: LabSdkTarget): Promise<FluxIQ> {
  return FluxIQ.connect({ url: target.url, ...(target.credential ? { credential: target.credential } : {}), ...(target.fetch ? { fetch: target.fetch } : {}), settings: { ...LAB_CLIENT_SETTINGS } });
}
