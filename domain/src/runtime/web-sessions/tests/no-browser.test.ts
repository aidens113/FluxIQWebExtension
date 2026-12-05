// A web FluxNode run with no browser connected, through Core's own FluxNode service over the registered web domain: it
// waits for the person to connect their browser, with a handle, and no model is asked, at its start or carried on too soon.

import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { FluxIQ } from "fluxiq";
import { WEB_AUTOMATION_DOMAIN_ID, registerWebAutomationDomain } from "../../..";
import { webAutomationDomain } from "../../../manifest";

type FluxNodes = FluxIQ["programs"]["fluxNodes"];
type Caller = Parameters<FluxNodes["start"]>[0];
type Request = Parameters<FluxNodes["start"]>[1];
const OWNER: Caller = { principal: "owner", policy: "FluxNodeRunner", via: "open_mode" };
const CONNECT = "Connect your browser by opening the FluxIQ extension in it, then carry this on.";

test("a web run with no browser waits for the person to connect one, with no model call, and waits again when carried on too soon", async () => {
  const rootDir = await mkdtemp(path.join(os.tmpdir(), "web-no-browser-"));
  const options = { loadEnv: false, envFiles: [], modelProvidersEnabled: false, rootDir, domainId: WEB_AUTOMATION_DOMAIN_ID, domains: [webAutomationDomain] };
  const setup = FluxIQ.create(options);
  try { await setup.setup(); } finally { await setup.close(); }
  const fluxiq = FluxIQ.create(options);
  let asked = 0;
  const service = fluxiq.programs.automationStudio;
  try {
    registerWebAutomationDomain(fluxiq);
    service.bindLlmExecutionProvider(() => ({ provider: {
      metadata: { provider: "scripted", model: "scripted-web" },
      estimateCostUsd: () => 0.001,
      runTask: async () => {
        asked += 1;
        throw new Error("no model may be asked with no browser connected");
      }
    } }));
    const nodes = fluxiq.programs.fluxNodes;
    const run = async (request: Request) => {
      const started = await nodes.start(OWNER, request);
      assert.ok(started.ok, JSON.stringify(started));
      const { runId } = started.value;
      const stream = await nodes.events(OWNER, runId, 0, new AbortController().signal);
      assert.ok(stream.ok);
      for await (const event of stream.value) if (event.type === "ended") break;
      const state = await nodes.get(OWNER, runId);
      assert.ok(state.ok && state.value.result);
      return state.value.result;
    };
    const spec = { name: "archive.newest", runtime: WEB_AUTOMATION_DOMAIN_ID, goal: "List the newest three entries of the archive.", start: "https://archive.example/", scope: { acts: [] } };
    const first = await run({ spec } as unknown as Request);
    assert.equal(first.status, "waiting_for_person");
    assert.equal(first.waitingReason, "client");
    assert.equal(first.waitingFor, CONNECT);
    assert.equal(first.cost.calls, 0);
    assert.ok(first.resumeHandle);
    assert.ok(first.attemptId);

    const early = await run({ resumeHandle: first.resumeHandle } as Request);
    assert.equal(early.status, "waiting_for_person");
    assert.equal(early.waitingReason, "client");
    assert.equal(early.attemptId, first.attemptId);
    assert.equal(asked, 0);
  } finally {
    try { await fluxiq.close(); } finally { await rm(rootDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 25 }); }
  }
});
