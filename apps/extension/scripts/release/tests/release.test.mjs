import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { inflateSync } from "node:zlib";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { compareBuildInfo, hashBuildInputs, writeBuildInfo } from "../build-info.mjs";
import { renderIconPng } from "../icon-png.mjs";
import { REVIEWED_PERMISSIONS } from "../permission-review.mjs";
import { verifyExtensionTarget } from "../verify-extension-target.mjs";
import { readZip, writeZip } from "../zip-archive.mjs";

const extensionRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

test("a ZIP round-trips every entry byte for byte and is reproducible", () => {
  const entries = [
    { name: "manifest.json", data: Buffer.from("{\"a\":1}") },
    { name: "background/index.js", data: Buffer.from("x".repeat(5000)) },
    { name: "icons/icon16.png", data: renderIconPng(16) }
  ];
  const archive = writeZip(entries);
  assert.deepEqual(writeZip([...entries].reverse()), archive, "entry order does not change the bytes");
  const read = new Map(readZip(archive).map((entry) => [entry.name, entry.data]));
  assert.equal(read.size, 3);
  for (const { name, data } of entries) assert.deepEqual(read.get(name), data);
});

test("a ZIP refuses entry names that escape the archive root", () => {
  for (const name of ["../x", "/abs", "a\\b", ""]) assert.throws(() => writeZip([{ name, data: Buffer.alloc(1) }]));
});

test("each icon is a PNG of exactly its size", () => {
  for (const size of [16, 32, 48, 128]) {
    const png = renderIconPng(size);
    assert.equal(png.toString("ascii", 12, 16), "IHDR");
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
});

test("the 128 px icon has an amber node and transparent corners", () => {
  const png = inflateSync(renderIconPng(128).subarray(41, -16)); // IDAT payload: after signature, IHDR chunk and IDAT header; before its CRC and IEND
  const pixel = (x, y) => [...png.subarray(y * (128 * 4 + 1) + 1 + x * 4).subarray(0, 4)];
  // The node is at (23.5,16.5) of the 32-unit mark inside the 512 tile: (64 + 12 * n) / 512 of the edge.
  const nodeX = Math.round(((64 + 12 * 23.5) / 512) * 128);
  const nodeY = Math.round(((64 + 12 * 16.5) / 512) * 128);
  assert.deepEqual(pixel(nodeX, nodeY), [0xf5, 0xb8, 0x3d, 255]);
  assert.equal(pixel(0, 0)[3], 0, "the tile's rounded corner is transparent");
  assert.equal(pixel(127, 127)[3], 0);
});

test("the 16 and 32 px icons keep the amber node clear of the middle bar", () => {
  for (const size of [16, 32]) {
    const png = inflateSync(renderIconPng(size).subarray(41, -16));
    const pixel = (x, y) => [...png.subarray(y * (size * 4 + 1) + 1 + x * 4).subarray(0, 4)];
    const isAmber = ([r, g, b]) => r > 200 && g > 140 && b < 120;
    const isLight = ([r, g, b]) => r > 150 && g > 150 && b > 150;
    // The row through the middle bar: bar (light), then clear background, then the node.
    const y = Math.round(((64 + 12 * 16.5) / 512) * size);
    const row = Array.from({ length: size }, (_, x) => pixel(x, y));
    const firstAmber = row.findIndex(isAmber);
    assert.ok(firstAmber > 0, `${size}px: an amber node is on the middle row`);
    const lastLight = row.map(isLight).lastIndexOf(true);
    assert.ok(lastLight >= 0 && firstAmber - lastLight >= (size === 16 ? 3 : 6), `${size}px: the bar ends ${firstAmber - lastLight} px before the node`);
    const amber = Array.from({ length: size * size }, (_, i) => pixel(i % size, Math.floor(i / size))).filter(isAmber).length;
    assert.ok(amber >= (size * size) / 48, `${size}px: the node is a node of roughly a quarter of the tile across (${amber} px)`);
  }
});

test("the build stamp is current until an input changes, then names it", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "fluxiq-build-info-"));
  try {
    const source = path.join(root, "src.ts");
    await writeFile(source, "one");
    const target = path.join(root, "dist");
    await writeFile(path.join(root, "unused.ts"), "never read");
    await import("node:fs/promises").then(({ mkdir }) => mkdir(target));
    await writeBuildInfo(target, { target: "chrome", version: "1.0.0", inputs: await hashBuildInputs(root, [source]) });
    assert.deepEqual(await compareBuildInfo(target, root), { state: "current" });
    await writeFile(path.join(root, "unused.ts"), "edited");
    assert.deepEqual(await compareBuildInfo(target, root), { state: "current" }, "a file the bundle never read does not make it stale");
    await writeFile(source, "two");
    assert.deepEqual(await compareBuildInfo(target, root), { state: "stale", changed: ["src.ts"], removed: [] });
    await rm(source);
    assert.deepEqual(await compareBuildInfo(target, root), { state: "stale", changed: [], removed: ["src.ts"] });
    assert.equal((await compareBuildInfo(root, root)).state, "unstamped");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

/** A minimal target that passes, built from the real store manifests. */
async function targetFiles(manifestName, edit = (manifest) => manifest) {
  const manifest = edit(JSON.parse(await readFile(path.join(extensionRoot, manifestName), "utf8")));
  const files = new Map([["manifest.json", Buffer.from(JSON.stringify(manifest))]]);
  for (const size of [16, 32, 48, 128]) files.set(`icons/icon${size}.png`, renderIconPng(size));
  files.set("background/index.js", Buffer.from("import './x.js'; export {};"));
  files.set("background/x.js", Buffer.from("export const x = 1;"));
  files.set("content/index.js", Buffer.from("(() => {})();"));
  files.set("page-world/index.js", Buffer.from("(() => {})();"));
  for (const page of ["popup", "sidepanel"]) {
    files.set(`${page}/index.html`, Buffer.from('<div id="app"></div><link rel="stylesheet" href="./index.css"><script type="module" src="./index.js"></script>'));
    files.set(`${page}/index.css`, Buffer.from("body{}"));
    files.set(`${page}/index.js`, Buffer.from("export {};"));
  }
  if (typeof manifest.storage?.managed_schema === "string") {
    const schemaName = manifest.storage.managed_schema.replace(/^\.?\//, "");
    files.set(schemaName, await readFile(path.join(extensionRoot, schemaName)));
  }
  return { files, version: manifest.version };
}

test("the shipped Chrome and Firefox manifests verify", async () => {
  for (const [target, manifestName] of [["chrome", "manifest.chrome.json"], ["firefox", "manifest.firefox.json"], ["e2e-chromium", "manifest.e2e.json"]]) {
    const { files, version } = await targetFiles(manifestName);
    const { errors } = await verifyExtensionTarget({ target, files, expectedVersion: version });
    assert.deepEqual(errors, [], `${target}: ${errors.join("; ")}`);
  }
});

test("verification names each defect a browser or store would refuse", async () => {
  const cases = [
    ["firefox", "manifest.firefox.json", (m) => ({ ...m, browser_specific_settings: { gecko: { ...m.browser_specific_settings.gecko, strict_min_version: "109.0" } } }), /world MAIN/],
    ["firefox", "manifest.firefox.json", (m) => ({ ...m, permissions: [...m.permissions, "sidePanel"] }), /no side panel/],
    ["chrome", "manifest.chrome.json", (m) => ({ ...m, permissions: [...m.permissions, "cookies"] }), /"cookies", which is not in scripts\/release\/permission-review/],
    ["chrome", "manifest.chrome.json", (m) => ({ ...m, content_scripts: [{ matches: ["<all_urls>"], js: ["missing.js"] }] }), /names missing\.js/],
    ["chrome", "manifest.chrome.json", (m) => ({ ...m, icons: { ...m.icons, 48: "icons/icon16.png" } }), /16x16 but is declared as 48x48/],
    ["chrome", "manifest.chrome.json", (m) => { const { minimum_chrome_version: _dropped, ...rest } = m; return rest; }, /minimum_chrome_version/]
  ];
  for (const [target, manifestName, edit, expected] of cases) {
    const { files, version } = await targetFiles(manifestName, edit);
    const { errors } = await verifyExtensionTarget({ target, files, expectedVersion: version });
    assert.ok(errors.some((error) => expected.test(error)), `${target}: expected ${expected} in ${JSON.stringify(errors)}`);
  }
});

test("verification refuses a version drift, a broken script and store-only leftovers", async () => {
  const { files, version } = await targetFiles("manifest.chrome.json");
  files.set("content/index.js", Buffer.from("function ("));
  files.set("content/index.js.map", Buffer.from("{}"));
  const { errors } = await verifyExtensionTarget({ target: "chrome", files, expectedVersion: `${version}.1`, store: true });
  assert.ok(errors.some((error) => /does not match apps\/extension\/package\.json/.test(error)));
  assert.ok(errors.some((error) => /content\/index\.js does not parse/.test(error)));
  assert.ok(errors.some((error) => /must not contain content\/index\.js\.map/.test(error)));
});

test("the placeholder Firefox id warns in a build and fails a release", async () => {
  const { files, version } = await targetFiles("manifest.firefox.json");
  const build = await verifyExtensionTarget({ target: "firefox", files, expectedVersion: version });
  assert.ok(build.warnings.some((warning) => /placeholder/.test(warning)));
  const release = await verifyExtensionTarget({ target: "firefox", files, expectedVersion: version, release: true });
  assert.ok(release.errors.some((error) => /placeholder/.test(error)));
});

test("every reviewed permission carries its reason and use site", () => {
  for (const entry of REVIEWED_PERMISSIONS) {
    assert.ok(entry.why.length > 40, entry.permission);
    assert.ok(entry.usedBy.length > 0, entry.permission);
    assert.ok(entry.targets.length > 0, entry.permission);
  }
});

test("verification checks Chrome managed_schema presence and top-level schema rules", async () => {
  const missing = await targetFiles("manifest.chrome.json");
  missing.files.delete("managed_schema.json");
  const missingResult = await verifyExtensionTarget({ target: "chrome", files: missing.files, expectedVersion: missing.version });
  assert.ok(missingResult.errors.some((error) => /storage\.managed_schema names managed_schema\.json, which is not in the build/.test(error)));

  const invalid = await targetFiles("manifest.chrome.json");
  invalid.files.set("managed_schema.json", Buffer.from(JSON.stringify({ type: "object", additionalProperties: false, properties: {} })));
  const invalidResult = await verifyExtensionTarget({ target: "chrome", files: invalid.files, expectedVersion: invalid.version });
  assert.ok(invalidResult.errors.some((error) => /additionalProperties/.test(error)));
});

test("Chrome manifest enables native externally_connectable and omits static MAIN-world page-world injection", async () => {
  const chromeManifest = JSON.parse(await readFile(path.join(extensionRoot, "manifest.chrome.json"), "utf8"));
  assert.deepEqual(chromeManifest.externally_connectable, { matches: ["https://*/*", "http://*/*"] });
  assert.equal(chromeManifest.content_scripts.some((entry) => entry.world === "MAIN"), false);
  assert.deepEqual(chromeManifest.content_scripts.map((entry) => entry.js), [["content/index.js"]]);

  const e2eManifest = JSON.parse(await readFile(path.join(extensionRoot, "manifest.e2e.json"), "utf8"));
  assert.deepEqual(e2eManifest.externally_connectable, { matches: ["http://127.0.0.1/*", "http://localhost/*"] });
  assert.equal(e2eManifest.content_scripts.some((entry) => entry.world === "MAIN"), false);

  const schema = JSON.parse(await readFile(path.join(extensionRoot, "managed_schema.json"), "utf8"));
  assert.equal(schema.properties?.disablePageWorldHooks?.type, "boolean");
});
