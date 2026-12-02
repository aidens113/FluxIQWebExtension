import assert from "node:assert/strict";
import test from "node:test";
import { processesUsingRoots } from "../processes-using-roots.mjs";

const ROOTS = ["F:/fxlab/lab-ext", "F:\\fxlab\\!FluxIQ"];
const entry = (pid, parentPid, commandLine, name = "node.exe") => ({ pid, parentPid, name, commandLine });

test("a Lab child started by absolute path inside either root is found, in either slash and any case", async () => {
  const processes = [
    entry(10, 1, "\"C:\\Program Files\\nodejs\\node.exe\" F:\\fxlab\\lab-ext\\scripts\\lab\\run-lab.mjs run basic-form"),
    entry(11, 10, "chrome.exe --load-extension=f:/FXLAB/lab-ext/apps/extension/.lab-instances/lab-pair/dist/e2e-chromium", "chrome.exe"),
    entry(12, 10, "node F:/fxlab/!FluxIQ/apps/web/node_modules/next/dist/bin/next build"),
    entry(13, 1, "node F:\\!FluxIQWebExtension\\scripts\\lab\\run-lab.mjs run basic-form"),
    entry(14, 1, "node F:/fxlab/lab-core/packages/fluxiq/dist/index.js"),
  ];
  assert.deepEqual((await processesUsingRoots(ROOTS, { processes, selfPid: 99 })).map((found) => found.pid), [10, 11, 12]);
});

test("a root named on its own, as an argument, does not count", async () => {
  const processes = [entry(20, 1, "node scripts/lab/pair.mjs --ext-root F:/fxlab/lab-ext --core dev")];
  assert.deepEqual(await processesUsingRoots(ROOTS, { processes, selfPid: 99 }), []);
});

test("this process and its ancestors are the ones asking, and never count", async () => {
  const processes = [
    entry(30, 1, "bash -c \"ls F:/fxlab/lab-ext/domain && pnpm lab:pair\"", "bash.exe"),
    entry(31, 30, "cmd.exe /d /s /c \"node F:/fxlab/lab-ext/scripts/lab/pair.mjs\"", "cmd.exe"),
    entry(32, 31, "node F:/fxlab/lab-ext/scripts/lab/pair.mjs"),
    entry(33, 30, "node F:/fxlab/lab-ext/scripts/lab/run-lab.mjs run basic-form"),
  ];
  assert.deepEqual((await processesUsingRoots(ROOTS, { processes, selfPid: 32 })).map((found) => found.pid), [33]);
});

// Shaped like the listing recorded on 2026-12-01 for `cd "<lane>" && pnpm task
// sync-core` typed into Git Bash: the fork that exec'd pnpm's shell script
// (pid 16028) had exited, so Windows' chain from the task stopped at sh.exe and
// never reached the two shells whose command lines name the lane.
const LANE = "C:/Users/me/fxwork/t1015-paid-bigbox";
const CORE = "C:/Users/me/fxwork/!FluxIQ";
const quotedCd = `-c "source /c/Users/me/.claude/shell-snapshots/snapshot.sh && cd \\"${LANE}\\" && pnpm task sync-core --dry-run"`;
const gitBashChain = () => [
  { ...entry(15984, 264, "claude.exe --output-format stream-json", "claude.exe"), startedAt: 1000 },
  { ...entry(7268, 15984, `"C:\\Program Files\\Git\\bin\\bash.exe" ${quotedCd}`, "bash.exe"), startedAt: 2000 },
  { ...entry(12204, 7268, `"C:\\Program Files\\Git\\bin\\..\\usr\\bin\\bash.exe" ${quotedCd}`, "bash.exe"), startedAt: 2001 },
  // The fork's MSYS pid passed to sh and then to node through each exec, so
  // MSYS names node, not the sh.exe left waiting for it, as the shell's child.
  { ...entry(4400, 16028, "\"C:\\Program Files\\Git\\usr\\bin\\sh.exe\" /c/nvm4w/nodejs/pnpm task sync-core --dry-run", "sh.exe"), startedAt: 2003 },
  { ...entry(7812, 4400, "C:\\nvm4w\\nodejs\\node.exe C:\\nvm4w\\nodejs/node_modules/pnpm/bin/pnpm.cjs task sync-core --dry-run"), startedAt: 2004, posixParentPid: 12204 },
  { ...entry(21388, 7812, "C:\\WINDOWS\\system32\\cmd.exe /d /s /c node scripts/task/run-task.mjs \"sync-core\" \"--dry-run\"", "cmd.exe"), startedAt: 2005 },
  { ...entry(16164, 21388, "node  scripts/task/run-task.mjs \"sync-core\" \"--dry-run\""), startedAt: 2006 },
];

test("from Git Bash, the shells the command was typed into are reached through their POSIX parent and do not count", async () => {
  assert.deepEqual(await processesUsingRoots([CORE, LANE], { processes: gitBashChain(), selfPid: 16164 }), []);
  const windowsOnly = gitBashChain().map(({ posixParentPid, ...rest }) => rest);
  assert.deepEqual((await processesUsingRoots([CORE, LANE], { processes: windowsOnly, selfPid: 16164 })).map((found) => found.pid), [7268, 12204], "without the POSIX parent the chain breaks at the exited fork, which was the defect");
});

test("another agent's shell naming the lane still counts beside the asker's own Git Bash chain", async () => {
  const processes = [
    ...gitBashChain(),
    { ...entry(9100, 15984, `"C:\\Program Files\\Git\\bin\\bash.exe" -c "cd \\"${LANE}\\" && pnpm lab run"`, "bash.exe"), startedAt: 1500 },
    { ...entry(9101, 9100, `node ${LANE}/scripts/lab/run-lab.mjs run`), startedAt: 1501, posixParentPid: 9100 },
  ];
  assert.deepEqual((await processesUsingRoots([CORE, LANE], { processes, selfPid: 16164 })).map((found) => found.pid), [9100, 9101]);
});

test("a recorded parent id reused by a process that started later is not the parent, and still counts", async () => {
  const processes = [
    ...gitBashChain(),
    { ...entry(16028, 15984, `"C:\\Program Files\\Git\\bin\\bash.exe" -c "cd \\"${LANE}\\" && pnpm lab run"`, "bash.exe"), startedAt: 5000 },
  ];
  assert.deepEqual((await processesUsingRoots([CORE, LANE], { processes, selfPid: 16164 })).map((found) => found.pid), [16028]);
});

test("a shell that changes directory into a root counts, quoted, escaped or bare, in any of the ways a shell does it", async () => {
  const shell = (pid, commandLine) => entry(pid, 1, commandLine, "bash.exe");
  const processes = [
    shell(50, `"C:\\Program Files\\Git\\bin\\bash.exe" -c "source snap.sh && cd \\"${LANE}\\" && pnpm test"`),
    shell(51, `bash -c "cd ${LANE} && pnpm test"`),
    shell(52, `powershell.exe -Command "Set-Location -Path '${LANE.replaceAll("/", "\\")}'; pnpm test"`),
    shell(53, `cmd.exe /d /c "cd /d ${LANE.replaceAll("/", "\\")} && pnpm test"`),
    shell(54, `git -C ${LANE} status`),
    shell(55, `pnpm --dir "${LANE}" test`),
    shell(56, `pnpm --dir=${LANE} test`),
    shell(57, `bash -c "pushd ${LANE}/ && pnpm test"`),
  ];
  assert.deepEqual((await processesUsingRoots([LANE], { processes, selfPid: 99 })).map((found) => found.pid), [50, 51, 52, 53, 54, 55, 56, 57]);
});

test("a root named on its own any other way, or a sibling that only shares its prefix, does not count", async () => {
  const processes = [
    entry(60, 1, `node scripts/lab/pair.mjs --ext-root ${LANE} --core dev`),
    entry(61, 1, `node scripts/lab/pair.mjs --ext-root \\"${LANE}\\"`),
    entry(62, 1, `bash -c "cd ${LANE}-2 && pnpm test"`, "bash.exe"),
    entry(63, 1, `bash -c "cd \\"${LANE}-2\\" && pnpm test"`, "bash.exe"),
    entry(64, 1, `bash -c "echo cd-${LANE}"`, "bash.exe"),
  ];
  assert.deepEqual(await processesUsingRoots([LANE], { processes, selfPid: 99 }), []);
});

test("a path below a root counts however it is quoted", async () => {
  const processes = [
    entry(70, 1, `node ${LANE}/x`),
    entry(71, 1, `bash -c "node \\"${LANE}/x\\""`, "bash.exe"),
  ];
  assert.deepEqual((await processesUsingRoots([LANE], { processes, selfPid: 99 })).map((found) => found.pid), [70, 71]);
});

test("a parent cycle in the listing does not loop", async () => {
  const processes = [entry(40, 41, "node x"), entry(41, 40, "node F:/fxlab/lab-ext/y.mjs")];
  assert.deepEqual(await processesUsingRoots(ROOTS, { processes, selfPid: 40 }), []);
});
