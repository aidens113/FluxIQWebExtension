import type { UnitHistoryRow } from "fluxiq/ui";

/**
 * One part of the story the background keeps (`UnitHistory`, `fluxiq/ui`): the
 * rows numbered past `after` and up to `through`, less any of a unit released
 * meanwhile. A panel that holds the story through `after` holds it through
 * `through` once it has taken the part; one that does not has missed a part and
 * reads again. A part numbered from 0 is the start of the whole story, which a
 * read answers; what did not fit it follows in the parts after it.
 */
export type ActivityStoryPart = {
  /** The background worker that numbered the rows: another worker's numbers are another story. */
  worker: string;
  after: number;
  through: number;
  rows: UnitHistoryRow[];
  /** The units whose stories the background let go since the last part. */
  released: string[];
};
