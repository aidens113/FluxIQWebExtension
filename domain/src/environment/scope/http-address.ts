import { parseHttpAddress } from "../address";

/** The address, when it is a whole http or https one that names a host; otherwise nothing. */
export function httpAddress(address: string): URL | undefined {
  return parseHttpAddress(address);
}
