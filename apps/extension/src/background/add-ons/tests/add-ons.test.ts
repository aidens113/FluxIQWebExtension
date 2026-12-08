// Coverage of the add-on API: the gate, consent, capabilities, versioning, revocation and offers.
// `chrome` is a small fake: storage in memory, and add-ons as functions that answer a send.

import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

import { RUNTIME_MESSAGES } from "../../../shared/constants";
import { ADD_ON_MESSAGES, addOnStorage, decideAddOn, handleAddOnMessage, offerNeed } from "../index";
import { SAMPLE_ADD_ON_MANIFEST, createSampleAddOn } from "../sample/index";

const SELF = "fluxiq-self";
const SAMPLE = "sample-addon-id";
const DEADLINE = 5_000;
const PANEL = { id: SELF, url: `chrome-extension://${SELF}/sidepanel/index.html` };

let store: Record<string, unknown>;
let receivers: Record<string, (message: any) => unknown>;
let sent: Array<{ to: string; message: any }>;

beforeEach(() => {
  store = {};
  receivers = {};
  sent = [];
  (globalThis as any).chrome = {
    runtime: {
      id: SELF,
      getURL: (p: string) => `chrome-extension://${SELF}/${p}`,
      sendMessage: async (to: string, message: unknown) => {
        sent.push({ to, message });
        const receive = receivers[to];
        if (!receive) throw new Error("Could not establish connection");
        return receive(message);
      }
    },
    storage: {
      local: {
        get: async (key: string) => ({ [key]: store[key] }),
        set: async (items: Record<string, unknown>) => void Object.assign(store, items)
      }
    }
  };
});

const from = (id: string) => ({ id });
const sample = () => createSampleAddOn({ notify: () => undefined, deadlineMs: DEADLINE });
const hello = (over: Record<string, unknown> = {}) => ({ ...sample().hello(), ...over });
const grantSample = (capabilities = ["needs.person_check", "needs.sign_in", "needs.permission_notify"] as any) =>
  decideAddOn(PANEL, { action: "grant", addOnId: SAMPLE, capabilities });
const outcome = (offerId: string, over: Record<string, unknown> = {}) => ({ fluxiqAddOn: 1, type: ADD_ON_MESSAGES.needOutcome, offerId, outcome: "declined", reason: "relayed", ...over });
const need = (kind: any = "person_check") => ({ needId: "n1", kind, where: "shop.example", stepLabel: "Checkout", tabId: 7 });
const tick = () => new Promise((resolve) => setImmediate(resolve));

test("the sample manifest asks only for notifications", () => {
  assert.deepEqual(SAMPLE_ADD_ON_MANIFEST.permissions, ["notifications"]);
  assert.equal("host_permissions" in SAMPLE_ADD_ON_MANIFEST, false);
});

test("an unknown sender goes pending and is refused with consent_required; a message from it is refused until granted, then accepted", async () => {
  assert.deepEqual(await handleAddOnMessage(hello(), from(SAMPLE)), { ok: false, code: "consent_required" });
  assert.equal((await addOnStorage.read())[0]?.status, "pending");
  assert.deepEqual(await handleAddOnMessage(outcome("x"), from(SAMPLE)), { ok: false, code: "consent_required" });

  const granted = await grantSample();
  assert.equal(granted.ok, true);
  const reply: any = await handleAddOnMessage(hello(), from(SAMPLE));
  assert.equal(reply.ok, true);
  assert.equal(reply.status, "active");
  assert.deepEqual(reply.supported, [1]);

  // Accepted: the sample answers a real offer with its outcome message.
  receivers[SAMPLE] = () => undefined;
  const result = offerNeed(need());
  await tick();
  const offerId = sent.find((s) => s.message.type === ADD_ON_MESSAGES.needOffer)!.message.offerId;
  assert.deepEqual(await handleAddOnMessage(outcome(offerId), from(SAMPLE)), { ok: true });
  assert.deepEqual(await result, { outcome: "declined", reason: "relayed" });
});

test("the offer carries only the kind, where, the step label and the tab", async () => {
  await handleAddOnMessage(hello(), from(SAMPLE));
  await grantSample();
  const notified: string[] = [];
  const addOn = createSampleAddOn({ notify: (_t, m) => notified.push(m), deadlineMs: DEADLINE });
  receivers[SAMPLE] = (message) => addOn.onMessage(message);
  const final = await offerNeed(need("sign_in"));
  const offer = sent.find((s) => s.message.type === ADD_ON_MESSAGES.needOffer)!.message;
  assert.deepEqual(Object.keys(offer.need).sort(), ["kind", "needId", "stepLabel", "where"]);
  assert.equal(offer.tabId, 7);
  assert.deepEqual(final, { outcome: "declined", reason: "relayed" });
  assert.equal(notified.length, 1);
});

test("a message from a tab, from this extension or with no id is refused", async () => {
  for (const sender of [{ id: SAMPLE, tab: { id: 1 } }, { id: SELF }, {}] as any[]) {
    assert.deepEqual(await handleAddOnMessage(hello(), sender), { ok: false, code: "sender_not_allowed" });
  }
  assert.deepEqual(await addOnStorage.read(), []);
});

test("every internal runtime message is refused externally", async () => {
  await handleAddOnMessage(hello(), from(SAMPLE));
  await grantSample();
  for (const type of Object.values(RUNTIME_MESSAGES)) {
    for (const message of [{ type }, { type, fluxiqAddOn: 1 }]) {
      const reply: any = await handleAddOnMessage(message, from(SAMPLE));
      assert.equal(reply.ok, false, String(type));
    }
  }
});

test("a version mismatch and an unknown type are refused with their codes", async () => {
  assert.deepEqual(await handleAddOnMessage(hello({ apiVersion: 2 }), from(SAMPLE)), { ok: false, code: "api_version_unsupported", supported: [1] });
  assert.deepEqual(await handleAddOnMessage({ ...hello(), fluxiqAddOn: 2 }, from(SAMPLE)), { ok: false, code: "api_version_unsupported", supported: [1] });
  assert.deepEqual(await handleAddOnMessage({ fluxiqAddOn: 1, type: "fluxiq.addon.future_thing" }, from(SAMPLE)), { ok: false, code: "unknown_type" });
  assert.deepEqual(await handleAddOnMessage("hi", from(SAMPLE)), { ok: false, code: "invalid_message" });
});

test("a decision from anything but a control page is refused", async () => {
  await handleAddOnMessage(hello(), from(SAMPLE));
  for (const sender of [from(SAMPLE), { id: SELF }, { id: SELF, url: `chrome-extension://${SELF}/other.html` }, { id: SELF, url: `chrome-extension://${SELF}/sidepanel/index.html.evil` }]) {
    assert.deepEqual(await decideAddOn(sender, { action: "grant", addOnId: SAMPLE, capabilities: ["needs.person_check"] }), { ok: false, code: "not_control_page" });
  }
  assert.equal((await addOnStorage.read())[0]?.status, "pending");
  // A grant beyond what it asked for is refused too.
  await handleAddOnMessage(hello({ capabilities: ["needs.sign_in"] }), from(SAMPLE));
  assert.deepEqual(await decideAddOn(PANEL, { action: "grant", addOnId: SAMPLE, capabilities: ["needs.person_check"] }), { ok: false, code: "invalid_decision" });
});

test("revoking cancels the offer in flight and refuses the add-on afterwards", async () => {
  await handleAddOnMessage(hello(), from(SAMPLE));
  await grantSample();
  receivers[SAMPLE] = () => undefined;
  const result = offerNeed(need());
  await tick();
  const offerId = sent.find((s) => s.message.type === ADD_ON_MESSAGES.needOffer)!.message.offerId;
  await decideAddOn(PANEL, { action: "revoke", addOnId: SAMPLE });
  assert.deepEqual(await result, { outcome: "declined", reason: "cancelled" });
  await tick();
  const cancel = sent.find((s) => s.message.type === ADD_ON_MESSAGES.needCancel)!.message;
  assert.equal(cancel.offerId, offerId);
  assert.equal(cancel.why, "revoked");
  assert.deepEqual(await handleAddOnMessage(outcome(offerId), from(SAMPLE)), { ok: false, code: "revoked" });
  assert.deepEqual(await handleAddOnMessage(hello(), from(SAMPLE)), { ok: false, code: "revoked" });
  // Nothing is offered to it again.
  assert.deepEqual(await offerNeed(need()), { outcome: "declined", reason: "not_for_me" });
});

test("narrowing a grant ends offers that rest on the removed capability, and its outcome is refused", async () => {
  await handleAddOnMessage(hello(), from(SAMPLE));
  await grantSample();
  receivers[SAMPLE] = () => undefined;
  const result = offerNeed(need("sign_in"));
  await tick();
  await grantSample(["needs.person_check"]);
  assert.deepEqual(await result, { outcome: "declined", reason: "cancelled" });
});

test("resolved on a permission notification is refused, and the offer moves on", async () => {
  await handleAddOnMessage(hello(), from(SAMPLE));
  await grantSample();
  receivers[SAMPLE] = () => undefined;
  const result = offerNeed(need("permission"));
  await tick();
  const offerId = sent.find((s) => s.message.type === ADD_ON_MESSAGES.needOffer)!.message.offerId;
  assert.deepEqual(await handleAddOnMessage(outcome(offerId, { outcome: "resolved", reason: undefined }), from(SAMPLE)), { ok: false, code: "resolved_not_allowed" });
  assert.deepEqual(await result, { outcome: "declined", reason: "refused_by_guard" });
});

test("resolved in the reply to a permission offer is refused as well", async () => {
  await handleAddOnMessage(hello(), from(SAMPLE));
  await grantSample();
  receivers[SAMPLE] = (m) => outcome(m.offerId, { outcome: "resolved", reason: undefined });
  assert.deepEqual(await offerNeed(need("permission")), { outcome: "declined", reason: "refused_by_guard" });
});

test("resolved is accepted for a person check", async () => {
  await handleAddOnMessage(hello(), from(SAMPLE));
  await grantSample();
  receivers[SAMPLE] = (m) => outcome(m.offerId, { outcome: "resolved", reason: undefined });
  assert.deepEqual(await offerNeed(need("person_check")), { outcome: "resolved" });
});

test("a failed send is declined as lost_reply", async () => {
  await handleAddOnMessage(hello(), from(SAMPLE));
  await grantSample();
  delete receivers[SAMPLE];
  assert.deepEqual(await offerNeed(need()), { outcome: "declined", reason: "lost_reply" });
});

test("an outcome for an offer the add-on does not hold is refused", async () => {
  await handleAddOnMessage(hello(), from(SAMPLE));
  await grantSample();
  assert.deepEqual(await handleAddOnMessage(outcome("nope"), from(SAMPLE)), { ok: false, code: "unknown_offer" });
});

test("a damaged stored value reads as no add-ons", async () => {
  store["fluxiq.addOns"] = [{ addOnId: 5 }];
  assert.deepEqual(await addOnStorage.read(), []);
});
