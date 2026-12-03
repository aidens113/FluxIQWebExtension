import { httpAddress } from "./http-address";

/** Whether a FluxNode may start here: a whole http or https address, or why not. */
export function webEnvironmentStart(start: string): true | string {
  return httpAddress(start) === undefined ? "A start is a whole web address, such as https://example.com/page." : true;
}
