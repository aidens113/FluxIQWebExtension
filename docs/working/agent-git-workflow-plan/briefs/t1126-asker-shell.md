# Brief: the task tool counts its own shell as a process using the shared Core

**Goal.** `pnpm task sync-core`, and `pnpm task start` without `--core`, refuse to move the shared Core (`fxwork/!FluxIQ`) while any process is "working inside it or a worktree that shares it". The check is `scripts/worktree/processes-using-roots.mjs`: a process counts when its command line names a path below a root, and the asker and its ancestors are excluded.

Run from Git Bash as `cd <lane> && pnpm task sync-core`, it always refuses, naming two `bash.exe` processes even when nothing else runs. The asking shell's own processes are not recognised as ancestors. Run from PowerShell with a relative lane path, it passes.

Make the check exclude exactly the asker's own process chain, however it was launched (Git Bash, PowerShell, cmd), while still counting every other process whose command line names a path in a shared root.

**Worktree.** `C:/Users/osrs_/FluxStuff/fxwork/t1126/!FluxIQWebExtension`, branch `task/t1126-asker-shell-check`.

**Do:**
1. **Reproduce.** From Git Bash in a flat lane (for example `C:/Users/osrs_/FluxStuff/fxwork/t1015-paid-bigbox`), run `pnpm task sync-core --dry-run` while no other agent process is in any lane. Before the dry run, list the processes it would count and their parent chain with `scripts/worktree/process-list.mjs`. Find why the chain from `process.pid` does not reach the two `bash.exe` processes: an intermediate process that already exited, MSYS fork emulation, or a `.cmd` shim. Record the actual chain.
2. **Fix the cause.** The asker's chain must include its launching shell. Do not widen the exclusion so far that another agent's shell, whose command line names a lane, stops counting. If the cause makes the parent chain unreliable on Windows, give the asker an identity it passes down, for example an environment variable that the tool sets on its own children and that a process can be matched by. Keep the existing selection tests passing.
3. **Test.** Add a test over a recorded process listing shaped like the real Git Bash chain, as `processesUsingRoots` already accepts: the asker's shells are excluded, and an unrelated shell naming the lane is counted.
4. **Prove it live.** The real `pnpm task sync-core --dry-run` from Git Bash now reports no blocking process when nothing else runs. Do not run it without `--dry-run`.

**Owned:** `scripts/worktree/{processes-using-roots.mjs,process-list.mjs}`, their tests, and the callers' option plumbing in `scripts/task/` and `scripts/worktree/` if an identity must be passed.

**Must not touch:** product code, Core, git, working docs except your report. Write files with the file tools only.

**Acceptance** (quote each command and its output):
- `node --test scripts/worktree/tests/*.test.mjs scripts/task/tests/*.test.mjs`;
- the live dry run from Git Bash;
- `node scripts/structure-audit.mjs`.

**Report** to `docs/working/agent-git-workflow-plan/reports/t1126-asker-shell.md`. End with the return contract.
