// The Flow Settings driver and the diagnosis lane that calls it. Flow Settings
// has no call limit: a diagnosis is always one call, so the driver must never
// look for a call-count field. The adapting lanes that once shared this driver
// are gone (t1114); a build now runs as a FluxNode. These lanes drive a real
// browser and panel, so their call sites and field tables are held here at
// source level.

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const sourceDirectory = path.resolve(import.meta.dirname, "../../../../../packages/test-runner/src/demo-workspace");
const source = (name: string) => readFile(path.join(sourceDirectory, name), "utf8");

function settingsDriver(text: string): string {
  const start = text.indexOf("export async function configureFirstLiveDiagnosisViaUi");
  assert.notEqual(start, -1);
  const end = text.indexOf("export async function", start + 40);
  return text.slice(start, end);
}

test("the settings driver types no call count for either run", async () => {
  const text = await source("diagnosis-ui.ts");
  const body = settingsDriver(text);
  assert.match(body, /run: "diagnosis" \| "adaptation" = "diagnosis"/u);
  const limits = /run === "adaptation"\s*\?\s*(\[[^\n]*\])\s*:\s*(\[[^\n]*\]);/u.exec(body);
  assert.ok(limits, "the driver chooses its per-run limits in one place");
  assert.match(limits[1]!, /FIRST_LIVE_ADAPTATION_PROFILE\.budget\.maxTotalTokensPerRequest/u);
  assert.equal(limits[2], '[["Input tokens", "2000"], ["Output tokens", "512"], ["Total tokens", "3000"]]');
  assert.match(body, /\["Timeout \(seconds\)", "20"\], \["Max cost \(USD\)", "0\.25"\], \["Provider retries", "0"\]/u);
  // The Settings form has no such field, so no path through this file looks for one.
  assert.doesNotMatch(text, /max calls/iu);
});

test("the diagnosis lane keeps its exactly-one-call settings", async () => {

  const text = await source("diagnosis-lanes.ts");
  assert.match(text, /configureFirstLiveDiagnosisViaUi\(panelPage, flowTreeItemId, config\.pin, evidence\)/u);
});
