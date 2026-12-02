// Which running processes are working inside a set of worktrees, so a move or
// a removal never pulls files out from under something that has them loaded.
//
// A process counts when its command line does either of two things:
//
// - names a path *below* one of the roots. Long-running children are started
//   by absolute path -- `run-lab.mjs`, the scenario lab server, Chromium's
//   `--load-extension`, Core's Next build -- so work in flight shows up here;
// - changes directory into a root itself: `cd`, `chdir`, `pushd`,
//   `Set-Location` (or `sl`, with or without `-Path`/`-LiteralPath`), `-C` or
//   `--dir` followed by the root, quoted or not. A shell that does this is
//   working in the root even when what it starts there uses relative paths
//   (`node scripts/lab/run-lab.mjs`), which name no root at all.
//
// A root named on its own any other way, as in `--ext-root F:/fxlab/lab-ext`,
// does not count, and neither this process nor any of its ancestors counts:
// they are the ones asking. Command lines are compared with backslashes read
// as slashes and case ignored, after an escaped quote (`\"`, as a wrapped
// `bash -c "cd \"<root>\" && ..."` carries one) has lost its escape: that
// backslash is quoting, not a path separator, so `\"<root>\"` names the root
// itself, not a path below it.
//
// An ancestor is reached through either parent a process has: the one Windows
// (or the system) records, and, for a process started from Git Bash, its POSIX
// parent (`process-list.mjs`). Git Bash forks for a command and the fork execs
// it, and on Windows that exec is a new process whose recorded parent then
// exits, so the shell a command was typed into is reachable only through the
// POSIX parent. A recorded parent that started after its child is not that
// child's parent but a newer process given the same id, and is not followed:
// following it would excuse an unrelated process -- another agent's shell --
// from counting.
//
// The listing and this process's id are taken from the machine unless a caller
// supplies them, which is how the selection itself stays testable without a
// fixture process tree.

import { listProcesses } from "./process-list.mjs";

/**
 * @typedef {{ pid: number, parentPid: number | null, name: string, commandLine: string, startedAt?: number | null, posixParentPid?: number | null }} ListedProcess
 * @param {string[]} roots
 * @param {{ processes?: ListedProcess[], selfPid?: number }} [options]
 */
export async function processesUsingRoots(roots, options = {}) {
  const processes = options.processes ?? await listProcesses();
  const selfPid = options.selfPid ?? process.pid;
  const askers = askingChain(processes, selfPid);
  const bases = roots.map((root) => comparable(root).replace(/\/+$/u, ""));
  const below = bases.map((base) => `${base}/`);
  const entered = bases.map(changesDirectoryInto);
  return processes.filter((entry) => {
    if (askers.has(entry.pid)) return false;
    const line = comparable(entry.commandLine);
    return below.some((needle) => line.includes(needle)) || entered.some((pattern) => pattern.test(line));
  });
}

/**
 * Matches a comparable command line that changes directory into `base` itself.
 * @param {string} base a comparable root with no trailing slash
 */
function changesDirectoryInto(base) {
  const root = base.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  const directoryChange = String.raw`(?:(?:^|[\s;&|("'])(?:cd|chdir|pushd|set-location|sl)(?:\s+/d)?(?:\s+-(?:literalpath|path))?\s+|(?:^|\s)(?:-c|--dir)(?:\s+|=))`;
  return new RegExp(String.raw`${directoryChange}(["']?)${root}/?\1(?=$|[\s;&|)"'])`, "u");
}

/** @param {ListedProcess[]} processes @param {number} selfPid */
function askingChain(processes, selfPid) {
  const byPid = new Map(processes.map((entry) => [entry.pid, entry]));
  const askers = new Set([selfPid]);
  const pending = [selfPid];
  while (pending.length > 0) {
    const child = byPid.get(/** @type {number} */ (pending.pop()));
    if (!child) continue;
    for (const parentPid of [child.parentPid, child.posixParentPid]) {
      if (parentPid === null || parentPid === undefined || askers.has(parentPid) || !startedBefore(byPid.get(parentPid), child)) continue;
      askers.add(parentPid);
      pending.push(parentPid);
    }
  }
  return askers;
}

/** Whether `parent` could have started `child`; unknown start times are given the benefit of the doubt. */
function startedBefore(parent, child) {
  if (!parent) return true;
  if (typeof parent.startedAt !== "number" || typeof child.startedAt !== "number") return true;
  return parent.startedAt <= child.startedAt;
}

function comparable(text) {
  return text.replaceAll("\\\"", "\"").replaceAll("\\", "/").toLowerCase();
}
