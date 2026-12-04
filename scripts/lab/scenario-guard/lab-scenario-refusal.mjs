// The Lab launcher's scenario guard: `run-lab.mjs` asks it before the live-run
// guards, the Core checks and the build, so a run on any scenario outside the
// ten realistic ones starts nothing and records nothing in the spend ledger.
//
// The list is the runner's (`packages/test-runner/src/realistic-scenarios/index.ts`),
// imported from source because the runner may not be built yet: that file
// imports nothing and uses only erasable TypeScript, which Node strips.

import { readFileSync } from "node:fs";
import path from "node:path";
import { parseRealSiteTask } from "@fluxiq-web-extension/test-runner/real-site-task";
import { unrealisticScenarioRefusal } from "@fluxiq-web-extension/test-runner/realistic-scenarios";

/** The subcommands that name one scenario, right after the command. */
const ONE_SCENARIO = new Set(["run", "interactive", "replay", "attempt", "offline-preflight", "recorded-capture", "recorded-read"]);

/**
 * The refusal for Lab arguments that would open a scenario outside the ten, or
 * `null` when they open none or only realistic ones. `matrix --all` is
 * admitted: the runner expands it to the realistic scenarios only. A bench's
 * scenarios come from its corpus, which the runner checks once it has loaded it.
 *
 * @param {readonly string[]} args the Lab arguments, as `run-lab.mjs` received them
 * @returns {string | null}
 */
export function labScenarioRefusal(args) {
  const [command, ...rest] = args;
  if (["recorded-replay", "recorded-capture", "recorded-read", "offline-preflight"].includes(command) && rest.includes("--live-llm")) {
    return `lab ${command} is provider-free and refuses --live-llm before any provider setup.`;
  }
  if (command === "real-attempt") return realAttemptRefusal(rest);
  if (command === "fluxnode-host") {
    if (rest.includes("--live-llm")) return "lab fluxnode-host is provider-free and refuses --live-llm before any provider setup.";
    const named = rest.flatMap((value, index) => value === "--scenario" ? [rest[index + 1]] : []);
    if (named.length !== 1 || named[0] === undefined || named[0].startsWith("--")
      || rest.some((value) => value.startsWith("--scenario") && value !== "--scenario")) {
      return "lab fluxnode-host requires exactly one --scenario <scenario-id>, held to the ten realistic scenarios before anything starts.";
    }
    return unrealisticScenarioRefusal([named[0]], "lab fluxnode-host");
  }
  if (command !== undefined && ONE_SCENARIO.has(command)) {
    const scenarioId = rest[0];
    if (scenarioId === undefined || scenarioId.startsWith("--")) {
      return `lab ${command} takes its scenario right after the command (lab ${command} <scenario> ...), so the Lab can hold it to the ten realistic scenarios before it builds or starts anything.`;
    }
    return unrealisticScenarioRefusal([scenarioId], `lab ${command}`);
  }
  if (command === "matrix") {
    const json = option(rest, "--scenarios-json");
    if (json === undefined) return null;
    let parsed;
    try {
      parsed = JSON.parse(json);
    } catch (error) {
      if (error instanceof SyntaxError) return `lab matrix --scenarios-json is not JSON, so the Lab cannot hold its scenarios to the ten realistic ones.`;
      throw error;
    }
    if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== "string")) return `lab matrix --scenarios-json must be a JSON string array of scenario ids.`;
    return unrealisticScenarioRefusal(parsed, "lab matrix");
  }
  return null;
}

/** @param {readonly string[]} args @param {string} name */
function option(args, name) {
  const index = args.indexOf(name);
  const value = index === -1 ? undefined : args[index + 1];
  return value === undefined || value.startsWith("--") ? undefined : value;
}

/**
 * `lab real-attempt` opens no scenario: it opens the one real site a task file names (user rule, 2026-11-28: Lab tests run on
 * real websites, properly reviewed). It is admitted only with a task file that parses (`parseRealSiteTask`), and is always
 * live, so it needs `--live-llm`; every other start still has to name one of the ten realistic scenarios.
 * @param {readonly string[]} rest the arguments after the command
 * @returns {string | null}
 */
function realAttemptRefusal(rest) {
  const file = option(rest, "--task-file");
  if (file === undefined) return "lab real-attempt requires --task-file with the path of a real-site task file (packages/test-runner/real-site-tasks/*.json), so the Lab can check the site it opens before it builds or starts anything.";
  if (!rest.includes("--live-llm")) return "lab real-attempt is always live: it requires --live-llm.";
  let text;
  try {
    text = readFileSync(path.resolve(file), "utf8");
  } catch {
    return `lab real-attempt cannot read the task file ${file}.`;
  }
  try {
    parseRealSiteTask(text);
  } catch (error) {
    return `lab real-attempt refused the task file ${file}: ${error instanceof Error ? error.message : String(error)}`;
  }
  return null;
}
