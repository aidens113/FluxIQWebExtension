/**
 * Client-side G24 layer classification flags set by the web tree emitter (Steps 3 & 4).
 * Declared with `showToModel: false` in attributes so layer clearing distinguishes
 * dismissal paths (`wayOut`) from promotional/consent accept paths (`offer`) without
 * exposing classification hints to the model.
 */
export interface WebLayerFlags {
  /** Control closes, dismisses, rejects, or navigates out of an interrupting layer. */
  readonly wayOut?: boolean;
  /** Control accepts, allows, consents to, or takes an interrupting layer offer. */
  readonly offer?: boolean;
}
