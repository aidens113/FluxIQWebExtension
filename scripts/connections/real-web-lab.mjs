// Zero-cheat Real-Website Symbolic Chrome Lab harness.
// Drives the real built FluxIQ Chrome Extension (`apps/extension/dist/chrome`) inside
// real Playwright Chromium against real live public websites, wired directly to Core's
// production `createFluxNodeService` + `createFluxNodeSymbolicHost` with live
// `global-model.fxkm` + `env-web.fxkm` + persistent L3 compiled-flow store.
//
// Hard rules:
// - NO synthetic HTML fixtures, NO `--host-resolver-rules`, NO pre-authored GoalSpecs.
// - NO LLM calls (`teacherOnGap: "off"`, throwing `llmProviderResolver`).
// - `offlineEngine: true` and `recordings: true` always enabled.
// - Strictly read-only (`scope: { acts: ["read"] }`).
// - NEVER bypasses CAPTCHAs / Turnstile / anti-bot walls: logs `captcha_blocked` and skips cleanly.

import { parseArgs, runRealWebLab } from "./real-web-lab/index.mjs";
import { REAL_WEB_TASKS } from "./real-web-tasks.mjs";
import { REAL_WEB_TASKS_100, REAL_WEB_TASKS_100_BATCHES } from "./real-web-tasks-100/index.mjs";
import {
  COMMERCE_200_BATCHES,
  COMMERCE_200_BY_INDUSTRY,
  COMMERCE_200_TASKS
} from "./real-web-tasks-commerce-200/index.mjs";

async function main() {
  const args = parseArgs(process.argv.slice(2));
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
  } else if (args.suite === "all") {
    tasks = [...REAL_WEB_TASKS_100, ...COMMERCE_200_TASKS];
  } else {
    tasks = REAL_WEB_TASKS;
  }
  if (args.offset > 0 || args.limit !== undefined) {
    tasks = tasks.slice(args.offset, args.limit !== undefined ? args.offset + args.limit : undefined);
  }
  await runRealWebLab({ args, tasks });
}

void main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
