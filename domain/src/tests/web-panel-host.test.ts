import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { FluxIQ } from "fluxiq";
import { WEB_AUTOMATION_DOMAIN_ID } from "../constants";
import { registerWebAutomationDomain, createWebAutomationFluxIQ } from "../host";
import registerFluxIQHostDefault, { registerFluxIQHost } from "../web-panel-host";

test("registerFluxIQHost registers webEnvironment once and preserves native node runtime binding", async () => {
  const rootDir = await mkdtemp(path.join(os.tmpdir(), "web-panel-host-"));
  const fluxiq = FluxIQ.create({ rootDir });
  try {
    assert.equal(registerFluxIQHostDefault, registerFluxIQHost);
    assert.equal(registerFluxIQHost(fluxiq), fluxiq);
    assert.equal(registerFluxIQHost(fluxiq), fluxiq);
    const registered = fluxiq.domains.maybeGet(WEB_AUTOMATION_DOMAIN_ID);
    assert.ok(registered, "webEnvironment is registered");
    assert.ok(fluxiq.runtimeBundles?.forDomain(WEB_AUTOMATION_DOMAIN_ID), "domain runtime bundle is bound");
    assert.ok(fluxiq.programs.automationStudio.nativeRuntimeSummary(), "native node runtime provenance is bound");
  } finally {
    await fluxiq.close();
    await rm(rootDir, { recursive: true, force: true });
  }
});

test("createWebAutomationFluxIQ registers webEnvironment as default domainId", async () => {
  const rootDir = await mkdtemp(path.join(os.tmpdir(), "web-host-create-"));
  const fluxiq = createWebAutomationFluxIQ({ rootDir });
  try {
    assert.ok(fluxiq.domains.maybeGet(WEB_AUTOMATION_DOMAIN_ID));
    assert.equal(registerWebAutomationDomain(fluxiq), fluxiq);
  } finally {
    await fluxiq.close();
    await rm(rootDir, { recursive: true, force: true });
  }
});
