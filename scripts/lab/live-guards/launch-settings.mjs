// The recordings and offline-engine settings a live Lab launch will run with.
//
// A live run always uses both (the user's rule, 2026-11-30: "ALL test runs that we do live will use it"),
// so this reads every place the Lab's own side could turn either off: a flag on the Lab command, or a
// value the Lab's Core would be started with. Core's panel layers (workspace, project) belong to the
// isolated Core a Lab run starts, which begins from the defaults, and its resolver reports the values a
// run actually used on the run's result (`offline.settings`), which the runner checks again after the run.
//
// Nothing here turns either setting off. A value that cannot be read as on or off is read as not on:
// a guard that cannot confirm the settings does not guess.

/** @typedef {"recordings" | "offlineEngine"} SettingName */
/** @typedef {{ value: boolean, setBy: "default" | "server" | "client", source: string | null }} SettingReading */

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
 * @param {string[]} args the Lab arguments
 * @param {NodeJS.ProcessEnv} env
 * @returns {Record<SettingName, SettingReading>}
 */
export function describeLaunchSettings(args, env) {
  const reading = { recordings: { value: true, setBy: "default", source: null }, offlineEngine: { value: true, setBy: "default", source: null } };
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
  const variable = (name, setting) => {
    const given = env[name];
    if (given === undefined || given.trim() === "") return;
    reading[setting] = { value: readsAsOn(given), setBy: "server", source: name };
  };
  // Core's gateway-trace switch is the recording switch the Lab's Core reads today.
  variable("FLUXIQ_CLIENT_GATEWAY_TRACE", "recordings");
  variable("FLUXIQ_RECORDINGS", "recordings");
  variable("FLUXIQ_OFFLINE_ENGINE", "offlineEngine");
  return reading;
}
