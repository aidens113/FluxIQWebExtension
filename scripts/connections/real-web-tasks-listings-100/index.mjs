// 100-Website E-Commerce, Job Boards & Listing/Marketplace Symbolic Chrome Lab benchmark suite.
// 4 batches x 25 unique live public sites each = 100 sites, ordered largest -> mid-size -> smaller specialist.
// Strictly read-only, plain-English human instructions only, ZERO pre-authored GoalSpecs.

import { LISTINGS_100_MAJOR_ECOMMERCE } from "./major-ecommerce.mjs";
import { LISTINGS_100_MID_NICHE_ECOMMERCE } from "./mid-niche-ecommerce.mjs";
import { LISTINGS_100_JOB_BOARDS } from "./job-boards.mjs";
import { LISTINGS_100_LISTINGS_MARKETPLACES } from "./listings-marketplaces.mjs";

export {
  LISTINGS_100_MAJOR_ECOMMERCE,
  LISTINGS_100_MID_NICHE_ECOMMERCE,
  LISTINGS_100_JOB_BOARDS,
  LISTINGS_100_LISTINGS_MARKETPLACES
};

export const LISTINGS_100_BATCHES = Object.freeze({
  1: LISTINGS_100_MAJOR_ECOMMERCE,
  2: LISTINGS_100_MID_NICHE_ECOMMERCE,
  3: LISTINGS_100_JOB_BOARDS,
  4: LISTINGS_100_LISTINGS_MARKETPLACES
});

export const LISTINGS_100_TASKS = Object.freeze([
  ...LISTINGS_100_MAJOR_ECOMMERCE,
  ...LISTINGS_100_MID_NICHE_ECOMMERCE,
  ...LISTINGS_100_JOB_BOARDS,
  ...LISTINGS_100_LISTINGS_MARKETPLACES
]);

export const LISTINGS_100_BY_TIER = Object.freeze({
  major: Object.freeze(LISTINGS_100_TASKS.filter((task) => task.tier === "major")),
  mid: Object.freeze(LISTINGS_100_TASKS.filter((task) => task.tier === "mid")),
  small: Object.freeze(LISTINGS_100_TASKS.filter((task) => task.tier === "small"))
});
