import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assertAutomationStudioFlowScriptExamples,
  assertAutomationStudioFlowScriptGuidance,
  assertAutomationStudioLlmDomainSystemInstructions
} from "fluxiq/automation";
import { WEB_AUTOMATION_DOMAIN_ID } from "../../constants";
import {
  WEB_ENVIRONMENT_GUIDANCE,
  WEB_ENVIRONMENT_SCRIPT_EXAMPLES,
  WEB_ENVIRONMENT_SCRIPT_GUIDANCE,
  WEB_ENVIRONMENT_SYSTEM_INSTRUCTIONS,
  webEnvironment,
  webEnvironmentRejectionNext
} from "../index";

const FORBIDDEN_PATTERNS = [
  /\bt\d+\b/u,
  /\bweb\.output\./u,
  /\bcore\.full_page\b/u,
  /\b(checkout|shopping\s*cart|flight|hotel|airline|invoice|github|restaurant)\b/iu
];

function assertAbstractAndClean(text: string, label: string): void {
  for (const pattern of FORBIDDEN_PATTERNS) {
    assert.equal(pattern.test(text), false, `${label} matched forbidden pattern ${pattern}`);
  }
}

test("system instructions pass Core validation and stay clean, abstract, and sized for webEnvironment", () => {
  const checked = assertAutomationStudioLlmDomainSystemInstructions(WEB_ENVIRONMENT_SYSTEM_INSTRUCTIONS, WEB_AUTOMATION_DOMAIN_ID);
  assert.equal(checked.version, WEB_ENVIRONMENT_SYSTEM_INSTRUCTIONS.version);
  assertAbstractAndClean(checked.text, "system instructions");
  assert.match(checked.text, /\[n/u);
  assert.match(checked.text, /\bweb-automation\.read\b/u);
  assert.match(checked.text, /\bweb-automation\.read_list\b/u);
  assert.match(checked.text, /\bcoveredBy \[n\.\.\.\]/u);

  const combinedExamples = (webEnvironment.guidance.examples ?? []).join("\n");
  assertAbstractAndClean(combinedExamples, "guidance examples");
  assert.match(checked.text, /field\[search\].*consequences: \[\].*send_or_publish/u);
  assert.match(webEnvironment.actions.type.description, /search.*consequences: \[\].*send_or_publish/iu);
  assert.ok(checked.text.length + combinedExamples.length <= 1400, `instructions (${checked.text.length}) + examples (${combinedExamples.length}) stay well within Core's 4000-char system prompt limit`);
});

test("script guidance and script examples pass Core authoring assertions with abstract [n...] and web-automation.* ids", () => {
  const checkedGuidance = assertAutomationStudioFlowScriptGuidance(WEB_ENVIRONMENT_SCRIPT_GUIDANCE, WEB_AUTOMATION_DOMAIN_ID);
  const ops = checkedGuidance.act?.controlOperations ?? [];
  assert.ok(ops.length >= 4);
  for (const paragraph of ops) {
    assertAbstractAndClean(paragraph, "script guidance");
  }
  assert.ok(ops.some((p) => p.includes("web-automation.select")));
  assert.ok(ops.some((p) => p.includes("web-automation.check")));

  const checkedExamples = assertAutomationStudioFlowScriptExamples(WEB_ENVIRONMENT_SCRIPT_EXAMPLES, WEB_AUTOMATION_DOMAIN_ID);
  for (const section of [checkedExamples.format, checkedExamples.act, checkedExamples.loop, checkedExamples.state]) {
    assert.ok(section && section.length > 0);
    const joined = section.join("\n");
    assertAbstractAndClean(joined, "script examples");
    assert.match(joined, /\bweb-automation\./u);
  }
});

test("rejection next-step guidance maps every refusal cause accurately with [n...] and web-automation.* wording", () => {
  const cases: Array<[Parameters<typeof webEnvironmentRejectionNext>[0], RegExp]> = [
    [{ coveringLayerId: "n4" }, /\[n4\].*covered control/u],
    [{ action: "web-automation.click", rejectionReason: "Node n9 is not shown in view" }, /\[n\.\.\.\].*without brackets/u],
    [{ action: "web-automation.select", availableOptions: ["Option A", "Option B"] }, /web-automation\.select.*"Option A"/u],
    [{ action: "web-automation.read_list", rejectionReason: "unknown column" }, /web-automation\.read_list/u],
    [{ action: "web-automation.read", rejectionReason: "missing fields" }, /web-automation\.read/u],
    [{ action: "web-automation.navigate", rejectionReason: "address outside scope" }, /http or https address shown/u],
    [{ action: "web-automation.wait_for_text" }, /web-automation\.wait_for_text/u],
    [{ errorCode: "permission_denied", rejectionReason: "missing consequence declaration" }, /consequences.*web-automation\.click/u],
    [{ rejectionReason: "unexpected failure" }, /\[n\.\.\.\]/u]
  ];

  const eightOptions = ["O1", "O2", "O3", "O4", "O5", "O6", "O7", "O8"];
  const manyOptionsNext = webEnvironmentRejectionNext({ action: "web-automation.select", availableOptions: eightOptions });
  for (const option of eightOptions) {
    assert.ok(manyOptionsNext.includes(JSON.stringify(option)), `expected uncapped option ${option} in rejection next`);
  }

  for (const [ctx, expected] of cases) {
    const sentence = webEnvironmentRejectionNext(ctx);
    assert.match(sentence, expected);
    assertAbstractAndClean(sentence, `rejection next (${JSON.stringify(ctx)})`);
  }
});
