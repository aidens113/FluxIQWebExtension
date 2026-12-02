// FluxNodes are the only way a client uses Core (user, 2026-11-30): the extension's chat starts, follows, stops and
// carries on work only through `@fluxiq/sdk`'s client, so no code in the chat's transport, the panel relays or the
// wire contract names a legacy build or run endpoint. A name that comes back here is a way round the FluxNode.

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const REMOVED_ENDPOINTS = [
  "generate-flow-bootstrap-adaptation",
  "run-runtime-session",
  "start-runtime-session",
  "run-task-again",
  "carry-on-task-attempt",
  "run-project-part",
  "cancel-flow-bootstrap",
  "cancel-runtime-session",
  "pause-runtime-session",
  "resume-runtime-session"
];

/** Where the chat's FluxNode work is: the transport, the panel relays, and the wire contract. */
const OWNED = ["src/panel/chat", "src/background/panel", "src/background/automation-relay", "src/shared/protocol.ts", "src/shared/constants.ts"];

function packageRoot(): string {
  let directory = path.dirname(fileURLToPath(import.meta.url));
  while (!existsSync(path.join(directory, "manifest.chrome.json"))) {
    const parent = path.dirname(directory);
    assert.notEqual(parent, directory, "the extension package was not found above this test");
    directory = parent;
  }
  return directory;
}

function sourceFiles(target: string): string[] {
  if (!target.endsWith(".ts")) {
    return readdirSync(target, { withFileTypes: true }).flatMap((entry) => sourceFiles(path.join(target, entry.name)));
  }
  return [target];
}

test("no removed build or run endpoint is named in the chat, the panel relays or the wire contract", () => {
  const root = packageRoot();
  const files = OWNED.flatMap((entry) => sourceFiles(path.join(root, entry))).filter((file) => !file.endsWith("no-legacy-run-endpoints.test.ts"));
  assert.ok(files.length > 20, "the owned directories were read");
  const found: string[] = [];
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    for (const endpoint of REMOVED_ENDPOINTS) {
      if (text.includes(endpoint)) found.push(`${path.relative(root, file)}: ${endpoint}`);
    }
  }
  assert.deepEqual(found, []);
});
