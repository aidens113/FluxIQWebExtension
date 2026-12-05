import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { parseRealSiteTask } from "../index.js";

const valid = { taskId: "some-site-task", instruction: " Do the thing. ", startUrl: "https://example.com", expect: ["It lists things."], readOnly: true };
const text = (change: Record<string, unknown> = {}): string => JSON.stringify({ ...valid, ...change });

test("a valid task parses, with its words trimmed and its address normalised", () => {
  const task = parseRealSiteTask(text());
  assert.deepEqual(task, { taskId: "some-site-task", instruction: "Do the thing.", startUrl: "https://example.com/", expect: ["It lists things."], readOnly: true });
});

test("each field is checked, and the first thing wrong is named", () => {
  const refused: [Record<string, unknown>, RegExp][] = [
    [{ taskId: "Some Task" }, /taskId/u], [{ taskId: 4 }, /taskId/u], [{ instruction: "  " }, /instruction/u],
    [{ startUrl: "http://example.com" }, /https/u], [{ startUrl: "not a url" }, /https/u], [{ startUrl: "https://user:pw@example.com" }, /credentials/u],
    [{ expect: [] }, /expect/u], [{ expect: [""] }, /expect/u], [{ readOnly: false }, /readOnly/u], [{ extra: 1 }, /no field extra/u],
  ];
  for (const [change, why] of refused) assert.throws(() => parseRealSiteTask(text(change)), why, JSON.stringify(change));
  assert.throws(() => parseRealSiteTask("{"), /not JSON/u);
  assert.throws(() => parseRealSiteTask("[]"), /one JSON object/u);
});

test("every task file the repository ships parses", () => {
  const directory = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/u, "$1")), "..", "..", "..", "real-site-tasks");
  const files = readdirSync(directory).filter((name) => name.endsWith(".json"));
  assert.ok(files.length > 0);
  for (const name of files) assert.equal(parseRealSiteTask(readFileSync(path.join(directory, name), "utf8")).taskId, name.replace(/\.json$/u, ""));
});
