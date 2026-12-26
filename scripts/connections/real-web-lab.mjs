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
import { selectRealWebTasks } from "./task-suite-registry.mjs";

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const tasks = selectRealWebTasks(args);
  await runRealWebLab({ args, tasks });
}

void main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
