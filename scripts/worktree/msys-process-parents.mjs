// Which Windows process each process started from Git Bash (MSYS2, or any
// Cygwin-derived shell) was really started by, read from that runtime's own
// process table.
//
// Windows records a process's parent as the process that created it, and an
// MSYS `exec` creates a new Windows process and lets the old one exit. So a
// command typed into Git Bash -- `cd <lane> && pnpm task sync-core`, where the
// shell forks, the fork execs the `pnpm` shell script and that execs node --
// reaches Windows as a chain whose link to the shell is a process that no
// longer exists. The runtime still knows the POSIX parent of every process it
// started (`ps -l`: PID, PPID, PGID, WINPID), and that is the link this reads.
//
// A process the runtime did not start from one of its own has PPID 1 and gets
// no link here; Windows' own parent is the right one for it.

/**
 * @param {string} stdout what the runtime's `ps -a -l` printed
 * @returns {Map<number, number>} Windows pid -> the Windows pid of its POSIX parent
 */
export function parseMsysProcessParents(stdout) {
  const rows = [];
  for (const line of stdout.split(/\r?\n/u)) {
    // A leading status letter (I, O, S, ...) is printed for some processes.
    const match = /^\s*[A-Za-z]?\s*(\d+)\s+(\d+)\s+\d+\s+(\d+)\s/u.exec(line);
    if (match) rows.push({ pid: Number(match[1]), parentPid: Number(match[2]), winPid: Number(match[3]) });
  }
  const winPidOf = new Map(rows.map((row) => [row.pid, row.winPid]));
  const parents = new Map();
  for (const row of rows) {
    const parentWinPid = winPidOf.get(row.parentPid);
    if (row.parentPid !== 1 && parentWinPid !== undefined && parentWinPid !== row.winPid) parents.set(row.winPid, parentWinPid);
  }
  return parents;
}
