# Add-ons

Add-ons are companion browser extensions that FluxIQ can hand a moment to, such as "a person is needed here",
through a published, permissioned messaging API. They are never code FluxIQ loads: remote code loading is
forbidden, and an add-on runs only with the permissions its own store listing declared and the person
accepted when installing it.

Code: `apps/extension/src/background/add-ons/`. The panel's Add-ons page (list, consent, revoke) is built by
the panel; it reads `fluxiq.addOns` and calls `decideAddOn`.

## How an add-on reaches FluxIQ

Chrome: `chrome.runtime.sendMessage(<FluxIQ extension id>, message)`. Firefox: the same call with
`browser.runtime`, addressed by FluxIQ's gecko id. FluxIQ listens on `chrome.runtime.onMessageExternal` only,
through `handleAddOnMessage(message, sender)`. That listener is separate from the internal router and never
reaches `handleRuntimeMessage`, so an add-on can reach nothing the panel can.

The manifest key (Chrome manifest only):

```json
"externally_connectable": { "ids": ["*"] }
```

There is no `matches`, so no web page can connect. `"*"` lets any extension try; the person's consent, checked
against the browser-set `sender.id` on every message, is the gate, and it works the same on Firefox.

## Who may talk

A message is refused unless all of these hold:

- `sender.id` is a string and is not FluxIQ's own id;
- `sender.tab` is absent, so it is not a content script running in a web page;
- it parses as a known `fluxiq.addon.*` message carrying `fluxiqAddOn: 1`;
- for every message except `hello`, the add-on's record is `active` and holds the capability the message needs.

A refusal replies `{ ok: false, code }` and never throws. Codes:

| Code | Meaning |
| --- | --- |
| `sender_not_allowed` | Sender id missing, FluxIQ's own, or the message came from a tab. |
| `invalid_message` | Not an object, a missing or wrongly typed field. |
| `unknown_type` | A `fluxiq.addon.*` type this version does not know (or a type outside that family). |
| `api_version_unsupported` | The envelope or `hello.apiVersion` is not 1. The reply adds `supported: [1]`. |
| `consent_required` | The add-on is unknown or pending; the person has not decided. |
| `revoked` | The person revoked it. |
| `capability_not_granted` | It does not hold the capability this offer's kind needs. |
| `unknown_offer` | The offer is over, or was never this add-on's. |
| `resolved_not_allowed` | `resolved` for a permission notification. |

## Messages

Every message carries `fluxiqAddOn: 1` (the envelope) and a `type`.

**`fluxiq.addon.hello`** (add-on to FluxIQ), sent when the add-on starts:

```json
{ "fluxiqAddOn": 1, "type": "fluxiq.addon.hello", "apiVersion": 1, "name": "My Add-on",
  "version": "1.0.0", "publisher": "Me", "capabilities": ["needs.person_check"], "deadlineMs": 10000 }
```

`deadlineMs` (a positive number of milliseconds) is how long the add-on needs to answer an offer. Replies: unknown add-on gets
`{ ok: false, code: "consent_required" }` and is recorded as pending; an active one gets
`{ ok: true, apiVersion: 1, supported: [1], status: "active", granted: [...] }`. A later hello that asks for
more than was granted leaves the add-on active for what it has and puts the rest up for consent.

**`fluxiq.addon.need_offer`** (FluxIQ to add-on), sent with `runtime.sendMessage(addOnId, ...)`:

```json
{ "fluxiqAddOn": 1, "type": "fluxiq.addon.need_offer", "offerId": "...", "untilMs": 1760000000000,
  "tabId": 7, "need": { "needId": "...", "kind": "person_check", "where": "shop.example", "stepLabel": "Checkout" } }
```

`kind` is `person_check`, `sign_in` or `permission`. `where` is a place name and `stepLabel` the step's label;
either may be `null`, as may `tabId`.

**`fluxiq.addon.need_outcome`** (add-on to FluxIQ): the add-on's outcome for an offer, either as the reply to
the offer itself or later as its own message.

```json
{ "fluxiqAddOn": 1, "type": "fluxiq.addon.need_outcome", "offerId": "...", "outcome": "declined", "reason": "relayed" }
```

`outcome` is `resolved`, `handed_off` (optional `untilMs` moves the offer's deadline to that time) or
`declined` (optional `reason`: `not_for_me`, `unavailable`, `error`, `deadline`, `refused_by_guard`,
`lost_reply`, `answered_elsewhere`, `cancelled`, `relayed`; default `not_for_me`). A successful message
replies `{ ok: true }`. `resolved` on a `permission` offer is refused with `resolved_not_allowed`, and the
offer ends as `declined: refused_by_guard`.

**`fluxiq.addon.need_cancel`** (FluxIQ to add-on): `{ offerId, why }` with `why` one of `answered_elsewhere`,
`deadline`, `cancelled`, `revoked`. Sent when an offer ends without the add-on's outcome. Best effort.

If an offer cannot be delivered (the add-on was uninstalled or disabled), it ends as `declined: lost_reply`
and the next handler, or the person, gets the need. An offer with no answer by its deadline ends as
`declined: deadline`. The person always sees the question in FluxIQ and can answer at any moment.

## Capabilities

| Capability | The add-on is offered | It may report |
| --- | --- | --- |
| `needs.person_check` | person checks | `resolved`, `handed_off`, `declined` |
| `needs.sign_in` | sign-in walls | `resolved`, `handed_off`, `declined` |
| `needs.permission_notify` | permission questions, as a notification only | `handed_off`, `declined` |

Capabilities are granted one by one by the person. FluxIQ re-checks the capability on every message.

## Versioning

`apiVersion` is an integer major; 1 is the only one supported. Within a major, changes only add optional
fields and new message types, so an add-on must ignore fields it does not know. A new major is served beside
the old one for at least one FluxIQ release. An unknown type gets `unknown_type`.

## Consent and revocation

- Consent lives under `fluxiq.addOns` in `chrome.storage.local`, validated on every read; a damaged value
  reads as no add-ons. A record holds the id, name, publisher, version, requested and granted capabilities,
  status (`pending`, `active`, `revoked`), order and deadline.
- An unknown add-on's hello creates a `pending` record. FluxIQ opens no popup or notification for it, so an
  unknown extension cannot nag the person.
- Decisions are made only through `decideAddOn(sender, decision)`, which refuses unless the sender is one of
  FluxIQ's own control pages (`isControlPage`). So neither a web page nor an add-on can approve itself. A grant
  names capabilities the add-on asked for; it replaces what was granted before.
- Revoking sets `revoked`, clears every grant, ends every offer in flight (`declined: cancelled`, and the
  add-on gets `need_cancel` with `why: "revoked"`), and later messages get `revoked`. Narrowing a grant ends the
  offers that rested on the removed capability the same way.
- Uninstalling needs no extra permission: deliveries to it fail and become `lost_reply`.

## What an add-on never gets

Page text, screenshots, recordings, datasets, settings, pairing state, tokens or the project's id. It cannot
answer an ask, start, stop or steer a run, or make FluxIQ act on a page. For a permission question it is told
there is a question and can only send the person to FluxIQ; a permission is never granted by an add-on. After
an add-on reports `resolved`, the run judges the situation again rather than trusting the claim.

## Sample: FluxIQ Need Notifier

`background/add-ons/sample/` holds a first-party notifier. Its manifest is data (`SAMPLE_ADD_ON_MANIFEST`):
the `notifications` permission only, no host permissions. `createSampleAddOn({ notify, deadlineMs })` returns `hello()`,
which it sends on start, and `onMessage(message)`, whose return value it gives as the reply to an offer. On an
offer it shows a notification ("FluxIQ is waiting for you on shop.example. Open FluxIQ to continue.") and
replies `declined` with reason `relayed`: the person was told elsewhere and still answers in FluxIQ, so the
need moves on to them. It solves nothing and is the template for others. Glue in an add-on's own worker:

```ts
const addOn = createSampleAddOn({ deadlineMs: 10_000, notify: (title, message) => chrome.notifications.create({ type: "basic", iconUrl: "icon.png", title, message }) });
chrome.runtime.sendMessage(FLUXIQ_ID, addOn.hello());
chrome.runtime.onMessageExternal.addListener((message, sender, reply) => {
  if (sender.id === FLUXIQ_ID) reply(addOn.onMessage(message));
});
```

## Marketplace, later

The MVP has no public listing: the API, consent, the sample and these docs ship, and every add-on shows as
not verified by FluxIQ. Later: a directory on the website linking to each add-on's store pages, a FluxIQ-signed
capability descriptor an add-on presents in `hello` (verified against bundled public keys), a published review
checklist, and a signed revocation list relayed through the paired server.

## For the Core client level

`offerNeed(need)` offers a need (`{ needId, kind, where, stepLabel, tabId }`) to the person's active add-ons in
their order and resolves with how it ended (`resolved`, or `declined` with a reason); it is not wired to Core
yet. `cancelNeedOffers(needId, why)` ends the offers for a need answered elsewhere. The kinds and decline
reasons mirror Core's handler types (`packages/contracts/src/fluxnode/overrides/handlers/types.ts`).
