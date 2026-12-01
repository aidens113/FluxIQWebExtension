import { mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { before } from "node:test";
import { build } from "esbuild";
import { loadTestEntries } from "./load-test-entries.mjs";

// The extension's unit tests, on the domain's pattern (domain/scripts/test-domain.mjs):
// every `src/**/tests/*.test.ts` is bundled as its own entry and executed under
// node:test, so a new test file runs without being registered anywhere.
//
// The bundles run in Node, not a browser, so this runner covers pure logic: a
// module that touches `chrome` or the DOM while loading cannot be imported by a
// test here. Content-script behaviour is covered by the Playwright harness
// (`test:content`).
//
// EXTENSION_TEST_BUILD_LABEL sends the bundles to a per-label directory so
// concurrent runs (parallel workers) never overwrite each other's output;
// without a label they go to `default`. Every label directory sits under the
// ignored `.test-build-scratch/`, inside the package, so the bare `fluxiq` and
// `@fluxiq/client-gateway-websocket` imports left external resolve through the
// package's node_modules. `@fluxiq/ui-components` (the chat) is bundled, not
// external: its compiled `dist/` imports only `fluxiq/*`, which stays external.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceRoot = path.join(root, "src");

async function findTestEntries(directory, suffix = ".test.ts") {
  const found = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) found.push(...await findTestEntries(full, suffix));
    else if (entry.isFile() && entry.name.endsWith(suffix) && path.basename(directory) === "tests") found.push(full);
  }
  return found;
}

async function runExtensionTests() {
  const label = process.env.EXTENSION_TEST_BUILD_LABEL ?? "default";
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(label)) {
    throw new Error("EXTENSION_TEST_BUILD_LABEL must be lowercase kebab-case, at most 64 characters");
  }
  const outdir = path.join(root, ".test-build-scratch", label);

  // Path fragments on the command line narrow the run to the entries whose
  // package-relative path contains one of them, so a change is validated with the
  // tests beside it (`node scripts/test-extension.mjs panel/automations/tests`).
  // A fragment that matches nothing is refused rather than reported as a pass.
  const filters = process.argv.slice(2).map((filter) => filter.split(path.sep).join("/"));
  const selectedBy = (entries) => filters.length === 0
    ? entries
    : entries.filter((entry) => filters.some((filter) => path.relative(root, entry).split(path.sep).join("/").includes(filter)));

  const entryPoints = selectedBy((await findTestEntries(sourceRoot)).sort());
  const scriptEntries = selectedBy((await findTestEntries(path.join(root, "scripts"), ".test.mjs")).sort());
  if (filters.length > 0 && entryPoints.length + scriptEntries.length === 0) {
    throw new Error(`No extension test entry matches ${filters.map((filter) => JSON.stringify(filter)).join(", ")}`);
  }
  if (filters.length === 0 && entryPoints.length === 0) throw new Error("No extension tests found under src/**/tests/");

  // Only this label's directory is cleared, so a deleted test leaves no stale
  // bundle behind and a concurrent run under another label is untouched.
  await rm(outdir, { recursive: true, force: true });
  await mkdir(outdir, { recursive: true });
  if (entryPoints.length > 0) await build({
    entryPoints,
    outdir,
    outbase: sourceRoot,
    outExtension: { ".js": ".mjs" },
    bundle: true,
    platform: "node",
    target: ["node22"],
    format: "esm",
    // A test that imports the panel bundles its CSS, and the brand fonts
    // (ui-components styles/fonts.css) come with it. Node never draws them.
    loader: { ".woff2": "empty" },
    external: [
      "fluxiq",
      "fluxiq/*",
      "@fluxiq/client-gateway-websocket",
      "@fluxiq/client-gateway-websocket/*"
    ],
    sourcemap: "linked",
    logLevel: "silent"
  });

  // A failing assertion reports the test's source line, not the bundle's.
  process.setSourceMapsEnabled(true);

  // node:test reports an error thrown outside any test (while a bundle loads, or
  // from a timer a test left running) only as a one-line "# Error: ... asynchronous
  // activity after the test ended" and exits 1 with every test passing, naming no
  // file. This listener changes nothing about the exit code: it prints the stack so
  // that failure says where it came from (t941: a test file's static import loaded
  // a module that needs a page before the test had stubbed one).
  process.on("uncaughtException", (error) => {
    console.error(`test-extension: uncaught exception outside a test (the run will exit 1):
${error instanceof Error ? error.stack : String(error)}`);
  });

  // No test starts until every file is loaded. node:test starts the first test a
  // file registers while that file is still being imported, so without this gate
  // the first files' tests ran while later bundles were evaluated, and
  // evaluating a bundle holds the event loop: a stall of about three seconds in
  // the content batch, during which no timer a running test had set could fire.
  // A test that waits on a real clock -- the assert verb's polling window --
  // then overran its window for reasons that had nothing to do with it. The gate
  // is a root `before` hook, so it is not counted as a test.
  let allLoaded;
  const loading = new Promise((resolve) => { allLoaded = resolve; });
  before(() => loading);

  try {
    // A file that throws while it loads becomes a failing `<path> loads` test
    // and the rest still load, so no later file is silently skipped.
    const failedToLoad = await loadTestEntries({
      entries: entryPoints,
      relativeOf: (entry) => path.relative(root, entry).split(path.sep).join("/"),
      load: (entry) => import(pathToFileURL(path.join(outdir, path.relative(sourceRoot, entry).replace(/\.ts$/, ".mjs"))).href)
    });

    // The build and release scripts' own tests (scripts/**/tests/*.test.mjs) run in
    // the same node:test run: the build stamp, target verification and store
    // packaging are gates, so they are tested with the rest.
    failedToLoad.push(...await loadTestEntries({
      entries: scriptEntries,
      relativeOf: (entry) => path.relative(root, entry).split(path.sep).join("/"),
      load: (entry) => import(pathToFileURL(entry).href)
    }));
    if (failedToLoad.length > 0) {
      console.error(`${failedToLoad.length} extension test entries failed to load:\n${failedToLoad.map((relative) => `  ${relative}`).join("\n")}`);
    }
  } finally {
    allLoaded();
  }
}

await runExtensionTests();
