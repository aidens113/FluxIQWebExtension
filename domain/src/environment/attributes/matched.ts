import type { EnvironmentNodeAttributes } from "@fluxiq/contracts/environment-nodes";

/** What separates the segments of a selector or an xpath, besides whitespace: the web scorer's own split. */
const PATH_SEPARATORS = "/.>[]()=:";
/** What separates the segments of an address. */
const ADDRESS_SEPARATORS = "/.?=&";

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
  accessibleName: { weight: 24, compare: "text" },
  label: { weight: 20, compare: "text" },
  testId: { weight: 28, compare: "exact" },
  elementId: { weight: 26, compare: "exact" },
  role: { weight: 10, compare: "loose" },
  tag: { weight: 7, compare: "loose" },
  selector: { weight: 14, compare: "path", separators: PATH_SEPARATORS },
  xpath: { weight: 11, compare: "path", separators: PATH_SEPARATORS },
  href: { weight: 10, compare: "path", separators: ADDRESS_SEPARATORS },
  classNames: { weight: 5, compare: "set" },
  attributes: { weight: 6, compare: "pairs" },
  drawing: { weight: 6, compare: "exact" },
  recordKey: { weight: 20, compare: "exact" },
  dialogName: { weight: 10, compare: "exact" }
};
