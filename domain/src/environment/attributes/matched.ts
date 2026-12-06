import type { EnvironmentNodeAttributes } from "@fluxiq/contracts/environment-nodes";
import type { WebLayerFlags } from "./layer-flags";

/** What separates the segments of a selector or an xpath, besides whitespace: the web scorer's own split. */
const PATH_SEPARATORS = "/.>[]()=:";
/** What separates the segments of an address. */
const ADDRESS_SEPARATORS = "/.?=&";

const WEB_LAYER_FLAG_ATTRIBUTES: Record<keyof WebLayerFlags, { readonly showToModel: false }> = {
  // Client-side G24 layer classification flags set by the web tree emitter (Steps 3 & 4):
  // `wayOut` marks a dismiss/close/reject/decline path inside an interrupting layer;
  // `offer` marks an accept/allow/consent/subscribe offer inside an interrupting layer.
  wayOut: { showToModel: false },
  offer: { showToModel: false }
};

/**
 * What only tells one node from another, never shown to the model. The weights
 * are the web scorer's (`element-fingerprint/matcher.ts`, held equal by this
 * module's test) and the compare kinds those its equivalence test matched to it
 * (`element-fingerprint/tests/core-identity-equivalence.test.ts`). `drawing`,
 * `recordKey` and `dialogName` have no weight there: today the page applies them
 * as gates, and an exact compare keeps them one, since Core never takes two
 * nodes whose exact value differs for one.
 *
 * `elementId` is the author's id; a client leaves out one a page generates anew
 * each time, or its control would be another control on every visit.
 */
export const WEB_MATCHED_ATTRIBUTES: EnvironmentNodeAttributes = {
  accessibleName: { weight: 24, compare: "text", showToModel: false },
  stableName: { weight: 20, compare: "text", showToModel: false },
  label: { weight: 20, compare: "text", showToModel: false },
  testId: { weight: 28, compare: "exact", showToModel: false },
  elementId: { weight: 26, compare: "exact", showToModel: false },
  role: { weight: 10, compare: "loose", showToModel: false },
  tag: { weight: 7, compare: "loose", showToModel: false },
  selector: { weight: 14, compare: "path", separators: PATH_SEPARATORS, showToModel: false },
  xpath: { weight: 11, compare: "path", separators: PATH_SEPARATORS, showToModel: false },
  href: { weight: 10, compare: "path", separators: ADDRESS_SEPARATORS, showToModel: false },
  classNames: { weight: 5, compare: "set", showToModel: false },
  attributes: { weight: 6, compare: "pairs", showToModel: false },
  drawing: { weight: 6, compare: "exact", showToModel: false },
  recordKey: { weight: 20, compare: "exact", showToModel: false },
  dialogName: { weight: 10, compare: "exact", showToModel: false },
  ...WEB_LAYER_FLAG_ATTRIBUTES
};
