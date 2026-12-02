import assert from "node:assert/strict";
import test from "node:test";
import { parseMsysProcessParents } from "../msys-process-parents.mjs";

// Shaped like Git for Windows' `ps -a -l` on 2026-12-01: a shell started by a
// Windows program (PPID 1), a subshell it forked, and that subshell's fork that
// ran `pnpm`, exec'ing pnpm's shell script and then node: the fork's MSYS pid
// 123791 survives both execs and now names the Windows node.
const PS_LISTING = [
  "      PID    PPID    PGID     WINPID   TTY         UID    STIME COMMAND",
  "   123787       1  123787      15136  ?         197609 20:43:36 /usr/bin/bash",
  "   123789  123787  123787      12204  ?         197609 20:43:37 /usr/bin/bash",
  "I  123791  123789  123787       7812  pty0      197609 20:43:38 /c/nvm4w/nodejs/node",
  "",
].join("\r\n");

test("each process maps to the Windows pid of its POSIX parent, read through the MSYS pids", () => {
  assert.deepEqual([...parseMsysProcessParents(PS_LISTING)].sort(([a], [b]) => a - b), [[7812, 12204], [12204, 15136]]);
});

test("a process started by a Windows program (PPID 1) and a parent missing from the table get no link", () => {
  const parents = parseMsysProcessParents([
    "      PID    PPID    PGID     WINPID   TTY         UID    STIME COMMAND",
    "   200       1     200       3000  ?         197609 20:43:36 /usr/bin/bash",
    "   201     150     200       3001  ?         197609 20:43:36 /usr/bin/tail",
  ].join("\n"));
  assert.deepEqual([...parents], []);
});

test("output that is not a process table yields no links, never a guess", () => {
  assert.deepEqual([...parseMsysProcessParents("ps: unknown option -- l\n")], []);
});
