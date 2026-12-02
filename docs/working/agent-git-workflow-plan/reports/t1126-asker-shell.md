# Report: t1126 asker shell (worker-heavy)

## Outcome

Done. When run from Git Bash, the process check now walks up to the shell the
command was typed into, so `sync-core` no longer refuses because of its own
shells. Another shell that names the lane still counts. I proved this live
from Git Bash, PowerShell and cmd, with dry runs only.

## Follow-up from the lead: a stated rule for shells that change into a root

Following the lead's decision on the open question below, `processes-using-roots.mjs`
now counts a command line under one of two rules:

- it names a path below a root, as before;
- it changes directory into a root itself. That means `cd`, `chdir`, `pushd`,
  `Set-Location` or `sl` (optionally `-Path`/`-LiteralPath`, and `cd /d` for cmd),
  `-C` or `--dir` (a space or `=`), followed by the root. The root may be quoted
  with a matching quote or bare, and may end in a slash. The word before it may be
  preceded by the start of the line, whitespace, `; & | (` or a quote.

`comparable()` now removes the escape from `\"` before it turns backslashes into
slashes, so an escaped quote no longer makes a root look like a path below it. The
header comment states both rules and the escape handling.

New tests in `scripts/worktree/tests/processes-using-roots.test.mjs`:
- Counted, each a shell changing into the root: `cd \"<root>\" && pnpm test`
  (Git Bash wrapped), `cd <root>`, `Set-Location -Path '<root>'`,
  `cd /d <root>` (cmd), `git -C <root>`, `pnpm --dir "<root>"`, `--dir=<root>`,
  and `pushd <root>/`.
- Not counted: `--ext-root <root>`, `--ext-root \"<root>\"`, `cd <root>-2` and
  `cd \"<root>-2\"` (a prefix sibling), and `echo cd-<root>`.
- Counted: `<root>/x`, bare and escaped-quoted.

The asker's own Git Bash shells, which `cd \"<lane>\"`, are still excluded, and
another agent's shell doing the same still counts. Both are covered by the existing
chain tests, which still pass.

Validation of the follow-up:
- `node --test scripts/worktree/tests/*.test.mjs scripts/task/tests/*.test.mjs` printed
  `# tests 160 / # pass 160 / # fail 0 / # cancelled 0 / # skipped 0`.
- `node scripts/structure-audit.mjs` printed `structure-audit: passed (245 warning(s), 524 baselined).` and exited 0.
- Live from Git Bash in `fxwork/t1015-paid-bigbox` (all dry runs, `--to 15f361bcd...~1`
  unless noted):
  - The lane's `dev` code refused: `2 running process(es) ... bash.exe (pid 4228), bash.exe (pid 10676)`.
  - The t1126 code passed: `{...,"checkout":true,"build":true,...,"applied":false}`.
    With `--to dev` it printed `{...,"checkout":false,...,"applied":false}`.
  - With a background `Git\bin\bash.exe -c "cd \"<lane>\" && sleep 45"` running, the
    t1126 code refused with `3 running process(es) ... bash.exe (pid 19500), bash.exe (pid 18928), bash.exe (pid 20900)`,
    so a shell that changed into the lane is counted. I stopped the test shells
    afterwards and confirmed none were left.
- Not covered: a root written in MSYS form (`cd /c/Users/...`) is matched by
  neither rule, as before.

## Cause (reproduced, with the actual chain)

From Git Bash in `fxwork/t1015-paid-bigbox` I ran `cd "<lane>" && pnpm task sync-core --dry-run --to <dev~1>`.
I passed `--to dev~1` because the shared Core already equals Core's `dev`, and the
busy check only runs when a move is planned. The lane's current `dev` code refused:
`... 2 running process(es) are working inside it or a worktree that shares it, e.g. bash.exe (pid 18284), bash.exe (pid 15756)`.

The Windows parent chain of the asker, as recorded by a probe launched the same way:

```
16164 node.exe  (run-task)        <- 21388 cmd.exe /d /s /c node ...
21388 cmd.exe                     <- 7812 node.exe pnpm.cjs
7812  node.exe pnpm.cjs           <- 4400 sh.exe /c/nvm4w/nodejs/pnpm (the pnpm shim)
4400  sh.exe                      <- 16028  <not in listing: exited>
-- unreachable from here: 12204 usr\bin\bash.exe <- 7268 Git\bin\bash.exe <- 15984 claude.exe
```

The cause is the MSYS fork-and-exec pattern. Bash forks to run `pnpm`, and the
fork execs the `pnpm` sh shim. In MSYS, an exec starts a new Windows process
(sh.exe 4400), and the forked process (16028) then exits. The Windows parent
link therefore points at a dead pid, and the walk never reaches the two
`bash.exe` processes. It was not a `.cmd` shim: `cmd.exe` stays alive and
the chain through it is intact. MSYS's own process table (`usr\bin\ps.exe -a -l`:
PID, PPID, PGID, WINPID) still holds the POSIX parent. The forked process's MSYS
pid survives both execs (to sh, then to node), so MSYS records node 7812 as a
child of bash 12204.

Those two bash processes matched for a second reason. The Claude Bash tool wraps a
quoted `cd "<lane>"` as `cd \"<lane>\"`, and `comparable()` turns that `\"` into `/"`.
The lane then looks like a path *below* the root. An unquoted `cd <lane>` does not
match, and that is why the same command passed in some runs. I left this matching
unchanged; see Open questions.

## What changed and why

- `scripts/worktree/msys-process-parents.mjs` (new): parses an MSYS/Cygwin
  `ps -a -l` table into a map from each Windows pid to the Windows pid of its
  POSIX parent. It gives no link when the PPID is 1 (the process was started by a
  Windows program) or when the parent is missing from the table.
- `scripts/worktree/process-list.mjs`: the Windows query also selects
  `ExecutablePath` and a `StartedAt` time in Unix ms, taken from `CreationDate`.
  When a running process's executable directory holds `ps.exe` next to
  `msys-2.0.dll` or `cygwin1.dll`, that runtime's `ps.exe -a -l` is read. Each
  entry then gains `startedAt` and `posixParentPid`. If an MSYS table cannot be
  read, the listing fails with an error that names it. It does not silently drop
  the links (structure-audit `failure-as-empty`).
- `scripts/worktree/processes-using-roots.mjs`: the asker set is the closure over
  both parent links (Windows `parentPid` and `posixParentPid`). A parent that
  started after its child is a reused pid, not the real parent, so the walk does
  not follow it. Without that guard, the reused pid of the exited fork could excuse
  another agent's shell. If either start time is unknown, the link is followed,
  so recorded test listings without times behave as before.
- Tests: `scripts/worktree/tests/processes-using-roots.test.mjs` gained three cases
  over a listing shaped like the recorded Git Bash chain:
  - The asker's shells are excluded, and the same listing without POSIX links
    reproduces the defect (`[7268, 12204]`).
  - An unrelated shell and its child that name the lane are counted.
  - A process reusing the exited fork's pid with a later start is counted.

  `scripts/worktree/tests/msys-process-parents.test.mjs` is new and covers the parser.

No caller plumbing was needed, and no environment-variable identity. The parent
chain becomes reliable once the POSIX link is included.

## Commands run and observed results

- `node --test scripts/worktree/tests/*.test.mjs scripts/task/tests/*.test.mjs`, run in the t1126 worktree on the final code:
  `# tests 157 / # pass 157 / # fail 0 / # cancelled 0 / # skipped 0`.
- `node scripts/structure-audit.mjs`. The first run, before the final edit, reported
  `FAIL [failure-as-empty] scripts/worktree/process-list.mjs ... at line 67` for
  my `.catch(() => null)`. I fixed it to fail with a named error. The rerun printed
  `structure-audit: passed (245 warning(s), 524 baselined).` with exit 0.
- Live, from Git Bash in `fxwork/t1015-paid-bigbox` (all dry runs):
  - The lane's own `dev` code: `pnpm task sync-core --dry-run --to 15f361bcd...~1` gave
    `... 2 running process(es) ... bash.exe (pid 23140), bash.exe (pid 11912)` and
    `ELIFECYCLE Command failed with exit code 1`.
  - The t1126 code, launched through pnpm the same way:
    `pnpm --dir <scratch>/t1126-pkg run sync <rev>`, where `sync` runs
    `node t1126-sync.mjs` and that calls the t1126 worktree's `syncSharedCore({ repositoryRoot: <lane>, to, dryRun: true })`.
    - With `--to dev~1`: `{"core":"...fxwork\\!FluxIQ",...,"checkout":true,"install":false,"build":true,"sharedWith":"46 worktrees","applied":false}`. No blocking process.
    - With `--to dev`: `{...,"checkout":false,"install":false,"build":false,...,"applied":false}`.
    - With an unrelated background `Git\bin\bash.exe -c "sleep 45; : <lane>/other-agent"` running:
      `... 3 running process(es) ... bash.exe (pid 15796), bash.exe (pid 17396), bash.exe (pid 21556)`.
      That refusal is correct. I inferred, but did not check, that the three
      processes are the test shell's two bash.exe and the subshell stub that
      launched it. Its command line copies the calling shell's. I stopped the test
      shells afterwards and confirmed none were left.
  - The same t1126 dry run from PowerShell (`Set-Location <lane>; pnpm --dir ... run sync <dev~1>`) and from
    `cmd /d /c "cd /d <lane> && pnpm ... run sync <dev~1>"` printed the same passing JSON.
  - Listing fields on a real chain: `listed 303 in 2550 ms; startedAt on 303; posixParentPid on 23`.
    The chain was walked from node 2844 to bash 19948 (POSIX link) and on to claude.exe.
    Its Windows parent, 10768, had exited.

## Not verified

- I did not run the literal `pnpm task sync-core --dry-run` with the t1126 code.
  `run-task.mjs` derives its repository from its own location. The t1126 worktree
  has its own Core on the branch `task/t1126-asker-shell-check`, which is refused
  before the busy check. The flat lanes run `dev` code. The live proof therefore
  calls the t1126 `syncSharedCore` against the flat lane, through the same
  Git Bash -> sh -> pnpm -> cmd -> node chain. It needs repeating with the literal
  command once the change is on `dev`.
- I did not exercise MSYS2 or Cygwin installs other than Git for Windows, and did
  not run Linux or macOS. The POSIX branch is unchanged.
- I did not test the listing-error path when `ps.exe` fails.
- The listing gained a `ps.exe` call, roughly 2.5 s in total for the listing
  measured above. I did not compare it against the old timing.

## Open questions or contradictions found

- `comparable()` turns a quote-escaping backslash (`\"`) into `/`. As a result,
  `cd "<lane>"` inside a wrapped `bash -c` counts as naming a path *below* the lane.
  The module's own rule says that a root named on its own does not count. I left
  it alone, because those shells are usually the only sign that another agent is
  working in a lane: its node children start with relative paths
  (`node scripts/task/run-task.mjs`) and do not name the lane at all. Lane work
  started by relative path from a lane's cwd is therefore invisible unless the
  shell happens to quote the path. The lead should decide whether to match by
  process working directory instead.
- `index.mjs`'s prose list of modules does not mention `msys-process-parents.mjs`.
  It is internal to `process-list.mjs`, like `process-listing-json.mjs`, so I
  added no export.
