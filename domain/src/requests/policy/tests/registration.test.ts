import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { FluxIQ } from "fluxiq";
import { WEB_AUTOMATION_DOMAIN_ID } from "../../../constants";
import { registerWebAutomationDomain } from "../../../host";
import { webAutomationRequestPolicies as policies } from "..";

test("immutable registration accepts canonical equal policy and refuses conflict", () => {
  const owner = {};
  const first = policies.register(owner, { enabled: true, allowedOrigins: ["https://z.invalid", "https://a.invalid"] });
  assert.equal(policies.register(owner), first);
  assert.equal(policies.register(owner, { enabled: true, allowedOrigins: ["https://a.invalid", "https://z.invalid"] }), first);
  assert.throws(() => policies.register(owner, { enabled: false }), /Conflicting/);
  assert.equal(policies.read(owner), first);
  assert.equal(policies.read({}), undefined);
});

test("host registration refuses conflicting request policy before framework mutation", () => {
  const owner = {} as FluxIQ;
  const first = policies.register(owner);
  const enabled = { enabled: true, allowedOrigins: ["https://a.invalid"] };
  assert.throws(() => registerWebAutomationDomain(owner, enabled), /Conflicting/);
  assert.equal(policies.read(owner), first);
});

test("valid host registration registers webEnvironment and inherits immutable policy", async () => {
  const rootDir = await mkdtemp(path.join(os.tmpdir(), "web-request-policy-"));
  const fluxiq = FluxIQ.create({ rootDir });
  try {
    const input = { enabled: true, allowedOrigins: ["https://a.invalid"] };
    assert.equal(registerWebAutomationDomain(fluxiq, input), fluxiq);
    const original = policies.read(fluxiq);
    input.allowedOrigins.push("https://later.invalid");
    assert.equal(registerWebAutomationDomain(fluxiq), fluxiq);
    assert.equal(policies.read(fluxiq), original);
    assert.deepEqual(original?.allowedOrigins, ["https://a.invalid"]);
    assert.ok(fluxiq.domains.maybeGet(WEB_AUTOMATION_DOMAIN_ID), "webEnvironment is registered");
    assert.throws(() => registerWebAutomationDomain(fluxiq, { enabled: false }), /Conflicting/);
  } finally {
    await fluxiq.close();
    await rm(rootDir, { recursive: true, force: true });
  }
});
