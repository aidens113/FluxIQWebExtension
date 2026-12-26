import type { EnvironmentNodeAttributeDeclaration, EnvironmentNodeAttributes } from "@fluxiq/contracts/environment-nodes";

/** Printed as its bare name when true, and not at all when false. */
const FLAG: EnvironmentNodeAttributeDeclaration = { showToModel: true, modelFormat: "flag" };
/** Printed as `name="..."`. */
const NAMED: EnvironmentNodeAttributeDeclaration = { showToModel: true };
/** Printed as it is, with no name before it. */
const BARE: EnvironmentNodeAttributeDeclaration = { showToModel: true, modelFormat: "value" };

/**
 * What the model reads of a node on a page, in the order its line writes it.
 *
 * Only `text` and `frame` also count toward identity. A state (what a field
 * holds, whether a box is checked) never does: it is what a step changes, so a
 * control matched by it would be another control after the step. A state is two
 * flags where its absence would not say it, `open` and `closed` for one.
 *
 * - `kind`: what a person sees it as (`link`, `button`, `field`, `h2`, `li`).
 * - `text`: its words. `name`, `title` and `description` only where the author
 *   wrote other words beside them.
 * - `link`: its address as a reader needs it, relative on the page's own site
 *   (`href` holds the whole address and is never shown).
 * - `unavailable`: a frame whose content the browser lets no client read.
 *
 * `covered` says that something covers a node, and `coveredBy` which: a reference
 * to the covering node, shown as its Core id.
 */
export const WEB_SHOWN_ATTRIBUTES: EnvironmentNodeAttributes = {
  kind: BARE,
  text: { weight: 24, compare: "text", showToModel: true, modelFormat: "quoted" },
  name: NAMED,
  title: NAMED,
  description: NAMED,
  placeholder: NAMED,
  value: { ...NAMED, state: true },
  options: { ...NAMED, state: true },
  checked: { ...FLAG, state: "chosen" },
  unchecked: { ...FLAG, state: true },
  open: { ...FLAG, state: true },
  closed: { ...FLAG, state: true },
  selected: { ...FLAG, state: "chosen" },
  pressed: { ...FLAG, state: "chosen" },
  current: { ...FLAG, state: "chosen" },
  marked: { ...FLAG, state: "chosen" },
  disabled: { ...FLAG, state: true },
  required: { ...FLAG, state: true },
  readonly: { ...FLAG, state: true },
  invalid: { ...FLAG, state: true },
  focused: { ...FLAG, state: true },
  column: NAMED,
  datetime: NAMED,
  link: BARE,
  group: NAMED,
  layer: BARE,
  modal: FLAG,
  covered: { ...FLAG, state: true },
  coveredBy: { showToModel: true, modelFormat: "node" },
  covers: { ...NAMED, state: true },
  unavailable: FLAG,
  frame: { weight: 20, compare: "exact", showToModel: true },
  zone: { ...NAMED, state: true },
  listRole: { ...NAMED, state: true },
  aboveList: { showToModel: true, modelFormat: "node", state: true },
  regionRole: { ...NAMED, state: true },
  controlShape: { ...NAMED, state: true },
  origin: { ...NAMED, state: true },
  entityType: { ...NAMED, state: true },
  struck: { ...FLAG, state: true },
  prominence: { ...NAMED, state: true },
  visualRole: { ...NAMED, state: true },
  iconMeaning: { ...NAMED, state: true }
};
