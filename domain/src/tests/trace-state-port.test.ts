// The web host binds its half of Core's trace state rule beside its target readings
// (`../host.ts`), so a simulation against a recording can find it for this domain by id.
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { FluxIQ } from "fluxiq";
import type { AutomationStudioNativeNodeRuntime } from "fluxiq/automation";
import { WEB_AUTOMATION_DOMAIN_ID, registerWebAutomationDomain } from "..";
import { webAutomationDomain } from "../manifest";
import { webTraceStateDomain } from "../runtime/offline-reads/state-domain";

test("the web host binds its trace state domain on the native runtime it binds", async () => {
  const rootDir = await mkdtemp(path.join(os.tmpdir(), "web-trace-state-port-"));
  const fluxiq = FluxIQ.create({ loadEnv: false, modelProvidersEnabled: false, rootDir, domains: [webAutomationDomain] });
  try {
    const service = fluxiq.programs.automationStudio;
    const bind = service.bindNativeNodeRuntime.bind(service);
    let bound: AutomationStudioNativeNodeRuntime | undefined;
    service.bindNativeNodeRuntime = (runtime, identity) => {
      bound = runtime;
      return bind(runtime, identity);
    };
    registerWebAutomationDomain(fluxiq);
    assert.ok(bound, "the host bound a native runtime");
    assert.equal(bound.getTargetHooks(WEB_AUTOMATION_DOMAIN_ID)?.traceStateDomain, webTraceStateDomain);
    // The bundle's own readings are still there beside it.
    assert.ok(bound.getTargetHooks(WEB_AUTOMATION_DOMAIN_ID)?.controlParameterKeys);
  } finally {
    try {
      await fluxiq.close();
    } finally {
      await rm(rootDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 25 });
    }
  }
});
