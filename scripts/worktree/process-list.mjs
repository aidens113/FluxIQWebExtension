// Every running process's id, parent, name and command line, as the operating
// system reports them. A listing that cannot be read is an error, never an
// empty list: an empty list would read as "nothing is running in this worktree".
//
// On Windows each process also carries when it started, so a parent id that
// Windows has since given to a newer process is not mistaken for the parent,
// and, for a process started from Git Bash or another MSYS or Cygwin shell, the
// Windows pid of its POSIX parent (`msys-process-parents.mjs`): an MSYS `exec`
// replaces the Windows process, which breaks Windows' own parent chain between
// a command and the shell it was typed into. That runtime's `ps` is found
// beside its `msys-2.0.dll` or `cygwin1.dll`, in the directory of a running
// process's executable. A runtime whose `ps` cannot be read fails the listing,
// like an unreadable Windows listing, rather than quietly losing those links.

import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { parseMsysProcessParents } from "./msys-process-parents.mjs";
import { parseProcessListingJson } from "./process-listing-json.mjs";

const execFileAsync = promisify(execFile);
const WINDOWS_QUERY = [
  "Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine,ExecutablePath,",
  "@{Name='StartedAt';Expression={if ($_.CreationDate) { ([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds() } else { $null }}}",
  " | ConvertTo-Json -Compress",
].join("");
const MSYS_RUNTIMES = ["msys-2.0.dll", "cygwin1.dll"];
const MAX_BUFFER = 64 * 1024 * 1024;

/**
 * @returns {Promise<Array<{ pid: number, parentPid: number | null, name: string, commandLine: string, startedAt?: number | null, posixParentPid?: number | null }>>}
 */
export async function listProcesses() {
  if (process.platform === "win32") {
    const { stdout } = await execFileAsync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", WINDOWS_QUERY], { windowsHide: true, encoding: "utf8", maxBuffer: MAX_BUFFER });
    const parsed = parseProcessListingJson(stdout);
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    const posixParents = await msysParents(rows.map((row) => row.ExecutablePath));
    return rows.map((row) => {
      const pid = Number(row.ProcessId);
      return {
        pid,
        parentPid: row.ParentProcessId === null || row.ParentProcessId === undefined ? null : Number(row.ParentProcessId),
        name: String(row.Name ?? ""),
        commandLine: String(row.CommandLine ?? ""),
        startedAt: row.StartedAt === null || row.StartedAt === undefined ? null : Number(row.StartedAt),
        posixParentPid: posixParents.get(pid) ?? null,
      };
    });
  }
  const { stdout } = await execFileAsync("ps", ["-Ao", "pid=,ppid=,args="], { encoding: "utf8", maxBuffer: MAX_BUFFER });
  return stdout.split("\n").flatMap((line) => {
    const match = /^\s*(\d+)\s+(\d+)\s+(.*)$/u.exec(line);
    if (!match) return [];
    const commandLine = match[3].trim();
    return [{ pid: Number(match[1]), parentPid: Number(match[2]), name: path.basename(commandLine.split(/\s+/u)[0] ?? ""), commandLine }];
  });
}

/** @param {unknown[]} executablePaths */
async function msysParents(executablePaths) {
  const directories = new Set(executablePaths.filter((value) => typeof value === "string" && value !== "").map((value) => path.dirname(value).toLowerCase()));
  const runtimes = [...directories].filter((directory) => existsSync(path.join(directory, "ps.exe")) && MSYS_RUNTIMES.some((dll) => existsSync(path.join(directory, dll))));
  const parents = new Map();
  for (const directory of runtimes) {
    const ps = path.join(directory, "ps.exe");
    const listing = await execFileAsync(ps, ["-a", "-l"], { windowsHide: true, encoding: "utf8", maxBuffer: MAX_BUFFER }).catch((error) => {
      throw new Error(`Could not read the process table of the MSYS runtime in ${directory} (${ps} -a -l), so which shell started a process cannot be told.`, { cause: error });
    });
    for (const [pid, parentPid] of parseMsysProcessParents(listing.stdout)) parents.set(pid, parentPid);
  }
  return parents;
}
