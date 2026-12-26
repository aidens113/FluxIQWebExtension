// Central suite registry for real-web-lab task selection across all benchmark suites.

import { REAL_WEB_TASKS } from "./real-web-tasks.mjs";
import { REAL_WEB_TASKS_100, REAL_WEB_TASKS_100_BATCHES } from "./real-web-tasks-100/index.mjs";
import {
  COMMERCE_200_BATCHES,
  COMMERCE_200_BY_INDUSTRY,
  COMMERCE_200_TASKS
} from "./real-web-tasks-commerce-200/index.mjs";
import {
  LISTINGS_100_BATCHES,
  LISTINGS_100_BY_TIER,
  LISTINGS_100_TASKS
} from "./real-web-tasks-listings-100/index.mjs";
import {
  LISTINGS_200_BATCHES,
  LISTINGS_200_BY_TIER,
  LISTINGS_200_TASKS
} from "./real-web-tasks-listings-200/index.mjs";

export const REAL_WEB_ALL_TASKS = Object.freeze([
  ...REAL_WEB_TASKS_100,
  ...COMMERCE_200_TASKS,
  ...LISTINGS_100_TASKS,
  ...LISTINGS_200_TASKS
]);

export const REAL_WEB_SUITES = Object.freeze({
  "12": REAL_WEB_TASKS,
  "100": REAL_WEB_TASKS_100,
  commerce200: COMMERCE_200_TASKS,
  listings100: LISTINGS_100_TASKS,
  listings200: LISTINGS_200_TASKS,
  all: REAL_WEB_ALL_TASKS
});

function selectTieredSuiteTasks(args, batches, byTier, allTasks) {
  let tasks;
  if (args.batch !== undefined) {
    tasks = batches[args.batch] ?? [];
  } else if (args.tier !== undefined) {
    tasks = byTier[args.tier] ?? [];
  } else {
    tasks = allTasks;
  }
  if (args.batch !== undefined && args.tier !== undefined) {
    tasks = tasks.filter((task) => task.tier === args.tier);
  }
  return tasks;
}

export function selectRealWebTasks(args = {}) {
  let tasks;
  if (args.suite === "100") {
    tasks = args.batch !== undefined ? (REAL_WEB_TASKS_100_BATCHES[args.batch] ?? []) : REAL_WEB_TASKS_100;
  } else if (args.suite === "commerce200") {
    if (args.industry !== undefined) {
      tasks = COMMERCE_200_BY_INDUSTRY[args.industry] ?? [];
    } else if (args.batch !== undefined) {
      tasks = COMMERCE_200_BATCHES[args.batch] ?? [];
    } else {
      tasks = COMMERCE_200_TASKS;
    }
  } else if (args.suite === "listings100") {
    tasks = selectTieredSuiteTasks(args, LISTINGS_100_BATCHES, LISTINGS_100_BY_TIER, LISTINGS_100_TASKS);
  } else if (args.suite === "listings200") {
    tasks = selectTieredSuiteTasks(args, LISTINGS_200_BATCHES, LISTINGS_200_BY_TIER, LISTINGS_200_TASKS);
  } else if (args.suite === "all") {
    tasks = REAL_WEB_ALL_TASKS;
    if (args.tier !== undefined) {
      tasks = tasks.filter((task) => task.tier === args.tier);
    }
  } else {
    tasks = REAL_WEB_TASKS;
  }

  const offset = args.offset ?? 0;
  if (offset > 0 || args.limit !== undefined) {
    tasks = tasks.slice(offset, args.limit !== undefined ? offset + args.limit : undefined);
  }
  if (args.only) {
    tasks = tasks.filter((task) => args.only.has(task.id));
  }
  return tasks;
}
