// The recordings and offline-engine settings a live Lab launch will run with.
//
// A live run always uses both (the user's rule, 2026-11-30: "ALL test runs that we do live will use it"),
// so this reads every place the Lab's own side could turn either off: a named `fluxiq.settings.json`
// (`--settings` or `FLUXIQ_SETTINGS_FILE`), an environment switch, or a flag on the Lab command. Core's
// panel layers (workspace, project) belong to the isolated Core a Lab run starts, which begins from the
// defaults, and its resolver reports the values a run actually used on the run's result (`result.settings`,
// falling back to `result.offline.settings` on older fixtures), which the guard and runner check again
// after the run.
//
// Nothing here turns either setting off. A value or settings file that cannot be read as on or off is
// read as not on: a guard that cannot confirm the settings does not guess.

import { readFileSync } from "node:fs";

/** @typedef {"recordings" | "offlineEngine"} SettingName */
/** @typedef {{ value: boolean, setBy: string, source: string | null }} SettingReading */

const OFF_WORDS = new Set(["off", "false", "0", "no", "disabled"]);
const ON_WORDS = new Set(["on", "true", "1", "yes", "enabled"]);

/** @param {string} text @returns {boolean} on for an on word, off for any other word */
function readsAsOn(text) {
  const word = text.trim().toLowerCase();
  if (ON_WORDS.has(word)) return true;
  if (OFF_WORDS.has(word)) return false;
  return false;
}

/**
 * Reads `recordings` and `offlineEngine` from a named `fluxiq.settings.json` (`--settings` wins
 * over `FLUXIQ_SETTINGS_FILE`, matching Core). Missing or unreadable files fail closed.
 *
 * @param {string[]} args
 * @param {NodeJS.ProcessEnv} env
 * @param {Record<SettingName, SettingReading>} reading
 */
function applySettingsFile(args, env, reading) {
  const flagIndex = args.indexOf("--settings");
  let named = null;
  if (flagIndex !== -1) {
    const given = args[flagIndex + 1];
    if (given === undefined || given.trim() === "" || given.startsWith("--")) {
      reading.recordings = { value: false, setBy: "server", source: "--settings" };
      reading.offlineEngine = { value: false, setBy: "server", source: "--settings" };
      return;
    }
    named = given.trim();
  } else if (typeof env.FLUXIQ_SETTINGS_FILE === "string" && env.FLUXIQ_SETTINGS_FILE.trim() !== "") {
    named = env.FLUXIQ_SETTINGS_FILE.trim();
  }
  if (named === null) return;
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(named, "utf8"));
  } catch {
    reading.recordings = { value: false, setBy: "server", source: named };
    reading.offlineEngine = { value: false, setBy: "server", source: named };
    return;
  }
  const settings = parsed !== null && typeof parsed === "object" ? parsed.settings : null;
  if (settings === null || typeof settings !== "object" || Array.isArray(settings)) {
    reading.recordings = { value: false, setBy: "server", source: named };
    reading.offlineEngine = { value: false, setBy: "server", source: named };
    return;
  }
  if (settings.recordings !== undefined) {
    reading.recordings = { value: settings.recordings === true, setBy: "server", source: named };
  }
  if (settings.offlineEngine !== undefined) {
    reading.offlineEngine = { value: settings.offlineEngine === true, setBy: "server", source: named };
  }
}

/**
 * @param {string[]} args the Lab arguments
 * @param {NodeJS.ProcessEnv} env
 * @returns {Record<SettingName, SettingReading>}
 */
export function describeLaunchSettings(args, env) {
  const reading = { recordings: { value: true, setBy: "default", source: null }, offlineEngine: { value: true, setBy: "default", source: null } };
  applySettingsFile(args, env, reading);
  const variable = (name, setting) => {
    const given = env[name];
    if (given === undefined || given.trim() === "") return;
    reading[setting] = { value: readsAsOn(given), setBy: "server", source: name };
  };
  variable("FLUXIQ_RECORDINGS", "recordings");
  variable("FLUXIQ_OFFLINE_ENGINE", "offlineEngine");
  const flag = (name, setting, value) => {
    const index = args.indexOf(name);
    if (index === -1) return;
    const given = args[index + 1];
    const on = value === undefined ? (given === undefined || given.startsWith("--") ? false : readsAsOn(given)) : value;
    reading[setting] = { value: on, setBy: "client", source: name };
  };
  flag("--recordings", "recordings");
  flag("--offline-engine", "offlineEngine");
  flag("--no-tracing", "recordings", false);
  flag("--no-recordings", "recordings", false);
  flag("--no-offline-engine", "offlineEngine", false);
  return reading;
}
