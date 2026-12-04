import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { EvidenceBundle, EvidenceCaptureController, createCorrelationId } from "@fluxiq-web-extension/test-evidence";
import { EVIDENCE_UNCAPPED } from "@fluxiq-web-extension/test-contracts";
import { effectiveEvidencePolicy } from "../effective-evidence-policy.js";

const manifestDefaults = { screenshots: "events", trace: "failure", video: "failure", sampleFps: 0, reviewRequired: false } as const;

test("without --evidence the manifest drives screenshots, and uncaptured trace and video are published as off", () => {
  const policy = effectiveEvidencePolicy(manifestDefaults);
  assert.equal(policy.source, "manifest");
  assert.equal(policy.failureScreenshot, true);
  assert.deepEqual(policy.capture, { screenshots: "events", trace: "off", video: "off", sampleFps: 0, maxScreenshots: EVIDENCE_UNCAPPED, maxBytes: EVIDENCE_UNCAPPED, reviewRequired: false });
  assert.deepEqual(policy.unsupported, ["trace", "video"]);
});

test("a manifest asking for no screenshots keeps no failure screenshot either", () => {
  const policy = effectiveEvidencePolicy({ screenshots: "none", trace: "off", video: "off", reviewRequired: true });
  assert.equal(policy.capture.screenshots, "none");
  assert.equal(policy.failureScreenshot, false);
  assert.equal(policy.capture.reviewRequired, true);
  assert.deepEqual(policy.unsupported, []);
});

test("no manifest policy captures nothing", () => {
  const policy = effectiveEvidencePolicy(undefined);
  assert.equal(policy.capture.screenshots, "none");
  assert.equal(policy.failureScreenshot, false);
});

test("--evidence overrides the manifest's screenshots and failure screenshot but keeps its review flag", () => {
  const cases = [["none", "none", false], ["failure", "none", true], ["checkpoints", "checkpoints", true], ["events", "events", true]] as const;
  for (const [mode, screenshots, failureScreenshot] of cases) {
    const policy = effectiveEvidencePolicy({ ...manifestDefaults, reviewRequired: true }, mode);
    assert.equal(policy.source, "--evidence", mode);
    assert.equal(policy.capture.screenshots, screenshots, mode);
    assert.equal(policy.failureScreenshot, failureScreenshot, mode);
    assert.equal(policy.capture.reviewRequired, true, mode);
    assert.deepEqual(policy.unsupported, [], mode);
  }
});

test("a run captures every scheduled moment: no screenshot count or byte total stops it", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "effective-policy-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const bundle = new EvidenceBundle({ rootDirectory: root, runId: "run-1", scenarioId: "everything-store", redaction: { secrets: [] } });
  await bundle.initialize();
  let frame = 0;
  const controller = new EvidenceCaptureController(bundle, { ...effectiveEvidencePolicy(manifestDefaults).capture, minimumScreenshotIntervalMs: 0 }, {
    // Distinct 300 KB frames: 150 of them are 45 MB, past both the old 100-shot and the old 25 MB quota.
    async capture() {
      frame += 1;
      return { bytes: Buffer.from(`frame-${frame}-`.padEnd(300_000, "x")), mediaType: "image/png", redactionVerified: true };
    },
  });
  const correlation = { runId: "run-1", scenarioId: "everything-store", correlationId: createCorrelationId() };
  let quota = 0;
  let captured = 0;
  for (let index = 0; index < 150; index += 1) {
    const event = await controller.trigger({ trigger: "checkpoint", summary: `moment ${index}`, correlation });
    if (event.screenshot?.suppressed === "quota") quota += 1;
    if (event.screenshot?.path) captured += 1;
  }
  assert.equal(quota, 0, "no moment is suppressed for quota");
  assert.equal(captured, 150, "every one of 150 moments, past the old 100, was captured");
  await bundle.abort();
});
