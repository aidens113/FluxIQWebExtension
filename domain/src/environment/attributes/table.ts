import type { EnvironmentNodeAttributes } from "@fluxiq/contracts/environment-nodes";
import { WEB_MATCHED_ATTRIBUTES } from "./matched";
import { WEB_SHOWN_ATTRIBUTES } from "./shown";

/** Every attribute a node on a page carries: what the model reads, in that order, then what only tells one node from another. */
export const webEnvironmentAttributes: EnvironmentNodeAttributes = { ...WEB_SHOWN_ATTRIBUTES, ...WEB_MATCHED_ATTRIBUTES };
