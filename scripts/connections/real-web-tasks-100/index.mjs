// 145-Website Real-Web Symbolic Chrome Lab benchmark suite (145 unique public domains across 6 batches).
// Strictly read-only, plain-English human instructions only, ZERO pre-authored GoalSpecs.

import { REAL_WEB_TASKS_BATCH_1 } from "./dev-tech.mjs";
import { REAL_WEB_TASKS_BATCH_2 } from "./science-gov.mjs";
import { REAL_WEB_TASKS_BATCH_3 } from "./culture-finance.mjs";
import { REAL_WEB_TASKS_BATCH_4 } from "./jobs-travel.mjs";
import { REAL_WEB_TASKS_BATCH_5 } from "./ecommerce-consumer.mjs";
import { REAL_WEB_TASKS_BATCH_6 } from "./stress-gauntlet.mjs";

export const REAL_WEB_TASKS_100_BATCHES = Object.freeze({
  1: REAL_WEB_TASKS_BATCH_1,
  2: REAL_WEB_TASKS_BATCH_2,
  3: REAL_WEB_TASKS_BATCH_3,
  4: REAL_WEB_TASKS_BATCH_4,
  5: REAL_WEB_TASKS_BATCH_5,
  6: REAL_WEB_TASKS_BATCH_6
});

export const REAL_WEB_TASKS_100 = Object.freeze([
  ...REAL_WEB_TASKS_BATCH_1,
  ...REAL_WEB_TASKS_BATCH_2,
  ...REAL_WEB_TASKS_BATCH_3,
  ...REAL_WEB_TASKS_BATCH_4,
  ...REAL_WEB_TASKS_BATCH_5,
  ...REAL_WEB_TASKS_BATCH_6
]);
