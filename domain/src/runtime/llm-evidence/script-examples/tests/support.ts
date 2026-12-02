import assert from "node:assert/strict";
import { AutomationStudioNodeRegistry } from "fluxiq/automation";
import { listWebAutomationOutputNodeDefinitions } from "../../../../output-nodes";
import { WEB_FLOW_SCRIPT_EXAMPLES } from "../index";

const resolution = { scope: { kind: "domain" as const, domainId: "web-automation" }, runtimeCapabilities: ["web.actions"], permissions: ["web-automation.action"] };
const registry = new AutomationStudioNodeRegistry();
for (const definition of listWebAutomationOutputNodeDefinitions()) registry.register(definition);
// Core no longer renders a grammar around these examples (its Flow script format went with candidate
// authoring in t1114), so each section is exactly the worked examples this domain authored.
const sections = {
  format: WEB_FLOW_SCRIPT_EXAMPLES.format!.join("\n"),
  act: WEB_FLOW_SCRIPT_EXAMPLES.act!.join("\n"),
  loop: WEB_FLOW_SCRIPT_EXAMPLES.loop!.join("\n"),
  state: WEB_FLOW_SCRIPT_EXAMPLES.state!.join("\n")
};

function blocks(text: string): Array<[string, string]> {
  const found: Array<[string, string[]]> = [];
  for (const line of text.split("\n")) {
    if (/^Example\b.*:$/u.test(line)) found.push([line, []]);
    else found.at(-1)?.[1].push(line);
  }
  return found.map(([name, lines]) => [name, lines.join("\n")]);
}

function subset(actual: unknown, expected: unknown): void {
  if (expected !== null && typeof expected === "object" && !Array.isArray(expected)) {
    assert.ok(actual !== null && typeof actual === "object");
    for (const [key, value] of Object.entries(expected)) subset((actual as Record<string, unknown>)[key], value);
  } else assert.deepEqual(actual, expected);
}

export const exampleSupport = { resolution, registry, sections, blocks, subset };
