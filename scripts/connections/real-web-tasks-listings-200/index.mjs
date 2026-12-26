// 100-Website Wave 11 Expansion: E-Commerce, Job Boards & Listing/Marketplace Symbolic Chrome Lab suite.
// 4 batches x 25 unique live public sites each = 100 new sites, ordered largest -> mid-size -> smaller specialist.
// Strictly read-only, plain-English human instructions only, ZERO pre-authored GoalSpecs.

import { LISTINGS_200_ECOM_MAJOR_TO_MID } from "./ecom-major-to-mid.mjs";
import { LISTINGS_200_ECOM_MID_TO_SMALL } from "./ecom-mid-to-small.mjs";
import { LISTINGS_200_JOBS_BIG_TO_SMALL } from "./jobs-big-to-small.mjs";
import { LISTINGS_200_LISTINGS_MARKETPLACES } from "./listings-marketplaces-big-to-small.mjs";

export {
  LISTINGS_200_ECOM_MAJOR_TO_MID,
  LISTINGS_200_ECOM_MID_TO_SMALL,
  LISTINGS_200_JOBS_BIG_TO_SMALL,
  LISTINGS_200_LISTINGS_MARKETPLACES
};

export const LISTINGS_200_BATCHES = Object.freeze({
  1: LISTINGS_200_ECOM_MAJOR_TO_MID,
  2: LISTINGS_200_ECOM_MID_TO_SMALL,
  3: LISTINGS_200_JOBS_BIG_TO_SMALL,
  4: LISTINGS_200_LISTINGS_MARKETPLACES
});

export const LISTINGS_200_TASKS = Object.freeze([
  ...LISTINGS_200_ECOM_MAJOR_TO_MID,
  ...LISTINGS_200_ECOM_MID_TO_SMALL,
  ...LISTINGS_200_JOBS_BIG_TO_SMALL,
  ...LISTINGS_200_LISTINGS_MARKETPLACES
]);

export const LISTINGS_200_BY_TIER = Object.freeze({
  major: Object.freeze(LISTINGS_200_TASKS.filter((task) => task.tier === "major")),
  mid: Object.freeze(LISTINGS_200_TASKS.filter((task) => task.tier === "mid")),
  small: Object.freeze(LISTINGS_200_TASKS.filter((task) => task.tier === "small"))
});

export function getListings200TasksByBatch(batchNumber) {
  return LISTINGS_200_BATCHES[batchNumber] ?? Object.freeze([]);
}
