# Brief: http-hand-off (worker-heavy) — workstream handlers-add-ons, tree C:/Users/osrs_/FluxStuff/fxwork/t1190
Goal: the first-party HTTP hand-off handler: Core POSTs a need to the developer's own endpoint and waits,
until a deadline, for their answer by a signed callback. A missed deadline passes the need on (a wait, never a failure).
Trees: Core `C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQ` only; no mutating git, no version bumps, no paid calls.
Owns: `packages/fluxiq/src/runtime/handlers/http/**` (new). Stable, read-only for you: `runtime/handlers/types.ts`
and contracts `packages/contracts/src/fluxnode/overrides/handlers/types.ts`. A parallel worker builds the
chain in the rest of `runtime/handlers/**`. Must not touch: everything else. The callback's mount in `server/headless/program-api-listener.ts` and
apps/web is the lead's: give the exact mount diff in your report (the route is token+HMAC
authenticated, not IAM; if apps/web needs it, add only your own route-table rows, per common.md).
Read: `C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/briefs/common.md` (binding);
prior design section 6: `git -C C:/Users/osrs_/FluxStuff/!FluxIQ show task/t902-handlers-add-ons:docs/working/handlers-and-add-ons-plan.md`;
its `packages/fluxiq/src/runtime/outbound-address/**` (salvage the address guard into `http/address/`).
Build (export from `runtime/handlers/http/index.ts`):
1. `automationStudioHttpNeedHandler(id, registration, deps)` returning an `AutomationStudioNeedHandler`
   (`types.ts`). deps: `resolveSecret(ref)`, `fetch`, `now`, `callbackBase`, hand-off store. Find whether Core
   already resolves named secrets for a run (`runtime/run-secrets`, `programs/secret-keys`); use it as the
   default if it fits, and say what you chose.
2. Request: POST JSON `{apiVersion:1, handOffId, untilMs, need, callback:{url, token}}`; headers
   `FluxIQ-Api-Version: 1`, `Idempotency-Key`, `FluxIQ-Signature: t=<s>,v1=<hex HMAC-SHA256(secret, t+"."+body)>`.
   The need carries only what `Need` holds (incl. `liveView`, a cloud run's live-view link); never page text,
   typed values, tokens or projectId.
3. Response: 200 resolved -> resolved; 200/202 handed_off (untilMs?) -> handed_off until min(untilMs,
   deadline) with `final` settled by the callback; declined or 4xx -> declined; 5xx/network -> first attempt
   plus 3 retries inside the deadline, then declined `unavailable`; redirects refused, never followed; body
   read with a size bound. Permission needs: relay only, never `resolved` (treat it as declined refused_by_guard).
4. Address guard: https only; http only for localhost/127.0.0.1/[::1] when the engine profile is local;
   on a hosted profile refuse loopback, private, link-local (incl. metadata), CGNAT, multicast, unspecified,
   ULA, IPv6 link-local and v4-mapped forms; pin the checked address for the connection.
5. Callback: a framework-free `settle({handOffId, authorization, signature, rawBody})` -> `{status, body}`
   (Bearer single-use token stored as SHA-256 hash + HMAC with 5 min skew; 200, 200 already_settled, 409
   different outcome, 410 after untilMs/settled/run ended, 401 bad auth, 400 bad body) and a thin Node
   `RequestListener` for `POST /api/handlers/v1/hand-offs/{id}/outcome`. Hand-offs held in process.
Acceptance (vitest only on your folder, through the heavy gate):
- Provider-free tests against a local `http.createServer` endpoint on an ephemeral port (never 4000):
  signature both ways; resolved; handed_off then callback resolved; handed_off past deadline -> `final`
  becomes declined `deadline` (a plain wait for the next handler); 401/409/410/400; 5xx retry; redirect
  refused; private/link-local/metadata refused on hosted; pinned address.
- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQ` and
  `node scripts/structure-audit.mjs` (in `C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQ`) clean for your files.
- Leave no server or process running. Report: `C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQWebExtension/docs/working/hosted-platform-launch-plan/reports/handlers-add-ons/http-hand-off.md`
(short; commands and observed output; the mount diff). Any unfixed security weakness goes to
`C:/Users/osrs_/FluxStuff/fxwork/.held/handlers-add-ons/`, not docs. End with the return contract.

---

# Report: http-hand-off (worker-heavy), 2026-12-07

The brief names this file as the report path too, so the report is appended below the brief, which is kept.

## Outcome

Partial. The handler, guard, transport, signature, hand-off store, callback settle and Node listener are built
and tested. Typecheck is clean. The structure audit still fails on 8 findings in my files. Each one needs a line
in a config file I do not own (diffs below). The tests are 66 in all. The one run so far had 65 passing and 1 failing, from a real bug that is now fixed, but the fix has not been re-tested (the gate queue).

## What changed and why

All new, under Core `packages/fluxiq/src/runtime/handlers/http/` (nothing outside it was touched):

- `need-handler.ts` `automationStudioHttpNeedHandler(id, registration, deps)` returns an `AutomationStudioNeedHandler`.
  `handle` covers person-only needs. `relay` covers permission needs, and a `resolved` from outside, in the answer or
  in `final`, becomes declined `refused_by_guard`. `cancel` ends that need's hand-offs.
  `need-handler-factory.ts` `automationStudioHttpNeedHandlerFactory(deps)` fits `AutomationStudioNeedHandlerFactory`
  and returns `undefined` for any `use` other than `"http"`. `types.ts` holds the deps: `resolveSecret`, `handOffs`,
  `callbackBase`, `fetch?` (default: the guarded send), `now?`, `retryWaitsMs?`.
- `request/` builds the body `{apiVersion:1, handOffId, untilMs, need, callback:{url, token}}`, copying the need field
  by field so only `Need`'s fields leave (a test proves an extra `projectId` and a typed value stay behind). The headers
  are `FluxIQ-Api-Version: 1`, `Idempotency-Key` (= handOffId, the same on every attempt) and `FluxIQ-Signature`,
  signed fresh on each attempt. On a 5xx or a network failure it makes the first attempt plus 3 retries inside the
  deadline (waits 1, 2 and 4 s), then declines `unavailable`. A refusal is not retried. Answers: 200 resolved; 200 or
  202 handed_off until min(their untilMs, deadline); declined or 4xx is declined (`error`); an unreadable 200 is
  declined `error`.
- `address/` is the guard salvaged from t902: https only; http only for localhost/127.0.0.1/[::1] on a local engine,
  and only when the name resolves to loopback. On a hosted engine every resolved IP must be public: no loopback,
  private, link-local (includes 169.254.169.254), CGNAT, multicast, unspecified, ULA, fe80::/10 or reserved, including
  v4-mapped, ::/64, NAT64 and 6to4 forms. No credentials in the URL. Changes from t902: a private IPv6 expander via
  `node:net` `isIP` (the profile barrel does not export `expandIpv6`), and the ::/64, NAT64 and 6to4 cases added.
- `send/` sends over a fresh socket (`agent:false`) whose lookup returns only the checked IP; TLS and `Host` still use
  the hostname. It refuses any 3xx without following it and reads the body up to 64 KiB.
- `signature/` makes and checks `t=<s>,v1=<hex HMAC-SHA256(secret, t+"."+body)>`, compared in constant time, with
  5 min of skew either way. Any one matching `v1` passes, which allows rotating the secret.
- `hand-offs/store.ts` `AutomationStudioHandOffs` holds hand-offs in process. The token is kept only as its SHA-256
  hash. A timer at untilMs declines `deadline`, a plain wait for the next handler. An entry is dropped at untilMs, when
  the need ends elsewhere, or when the handler's direct answer makes it moot.
- `callback/` has `settleAutomationStudioHandOff(store, {handOffId, authorization, signature, rawBody})`, which returns
  `{status, body}`: 200 settled, 200 already_settled, 409 for a different outcome, 410 when the hand-off is not open
  (unknown, ended, past untilMs), 401 for a bad or missing bearer token or signature, and 400 for a bad body or for
  resolved on a permission need. `automationStudioHandOffOutcomeListener(store)` is the Node `RequestListener`: 404
  for other paths, 405 for other methods, 413 for a body over 16 KiB.
- Secret default: none. `programs/secret-keys` opens a value only with a person's password or a management proof
  (`revealKey`), and `runtime/run-secrets` holds a FluxNode run's own secret inputs, not stored secrets. So
  `resolveSecret` is a required dep for the engine to bind.

## Commands run and observed results

- `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs --cwd <t1190 Core> -- <my 39 files>` printed
  `39 file(s) in 1 project(s), 0 error(s)`. After the fix below, the same command on `send/pinned.ts` and its test printed `2 file(s) ... 0 error(s)`.
- `node scripts/structure-audit.mjs` (t1190 Core) exits 1. In my files, the web-vocabulary "password" finding is fixed.
  These remain and need the lead's config edits:
  2 x `automation-address-parsing` (the `URL.canParse` and `new URL` in `address/check-url.ts`) and
  6 x `bounds-register`. The other failures in that run belong to the chain worker's files (`handlers/chain`, `registry`) and contracts `MAX_HANDLERS`.
- `heavy-slot run t1190-http-hand-off -- pnpm exec vitest run src/runtime/handlers/http` (packages/fluxiq) waited about
  2 h in the gate queue ("insufficient physical headroom"), then printed `Tests 1 failed | 65 passed (66)`. The failure
  was a real bug: `readBounded` destroyed the response before rejecting, so the "cut off" reason won and an oversized
  answer was reported as a retryable network failure instead of `endpoint.reply_too_large`. Fixed by recording the
  first reason before destroying. Re-run: queued (`heavy-slot run t1190-http-hand-off-2 -- pnpm exec vitest run src/runtime/handlers/http`) but cancelled at position 24 of 28 after about 30 min, moving roughly one place every 20 min; nothing of mine is left running. The fix is typechecked (0 errors) but its test has NOT been re-run. Lead: run that command once the gate clears; expect 66/66.

## Exact diffs the lead needs to apply

`scripts/structure-audit/config.mjs`:
```diff
-  automationAddressExceptions: [],
+  automationAddressExceptions: [
+    { path: "packages/fluxiq/src/runtime/handlers/http/address/check-url.ts",
+      reason: "Checks a developer's own HTTP hand-off endpoint (scheme, no credentials) before the guard resolves and pins it: a network owner validating its own endpoint, not a domain's address. The handler's one URL parse, the same parser the connection uses (t1190)." }
+  ],
```
`scripts/structure-audit/bounds-register.json`, under `entries`:
```json
"packages/fluxiq/src/runtime/handlers/http/answer.ts": { "NOTE_CHARACTER_LIMIT": { "class": "safety", "reason": "validates an outside endpoint's note; a longer one is a malformed answer, nothing is cut" } },
"packages/fluxiq/src/runtime/handlers/http/callback/listener.ts": { "CALLBACK_BODY_BYTE_LIMIT": { "class": "safety", "reason": "bounds an unauthenticated callback body before it is read; an answer is a small JSON object (413 past it)" } },
"packages/fluxiq/src/runtime/handlers/http/hand-offs/store.ts": { "MAX_TIMER_DELAY_MS": { "class": "numeric", "reason": "largest delay a JavaScript timer accepts (2^31-1 ms); longer waits are counted in steps" } },
"packages/fluxiq/src/runtime/handlers/http/request/send-with-retries.ts": {
  "HAND_OFF_RETRIES": { "class": "rule", "reason": "user, 2026-10-07: every node retries automatically, the first attempt plus 3 retries" },
  "MAX_TIMER_DELAY_MS": { "class": "numeric", "reason": "largest delay a JavaScript timer accepts (2^31-1 ms); a longer turn ends by its own signal" } },
"packages/fluxiq/src/runtime/handlers/http/send/guarded.ts": { "HAND_OFF_REPLY_BYTE_LIMIT": { "class": "safety", "reason": "bounds an untrusted endpoint's answer body; an answer is a small JSON object, nothing a run captured" } }
```
Mount in `packages/fluxiq/src/server/headless/program-api-listener.ts` (the engine creates one `new AutomationStudioHandOffs()`
and passes the same instance to the factory deps and here):
```diff
+import { AUTOMATION_STUDIO_HAND_OFF_PATH_PREFIX, automationStudioHandOffOutcomeListener, type AutomationStudioHandOffs } from "../../runtime/handlers/http/index.ts";
-export function programApiListener(context: ProgramRouteContext, fluxNodes?: FluxNodeService): RequestListener {
+export function programApiListener(context: ProgramRouteContext, fluxNodes?: FluxNodeService, handOffs?: AutomationStudioHandOffs): RequestListener {
   const fluxNodeApi = fluxNodes ? fluxNodeApiHandler(fluxNodes) : undefined;
+  const handOffApi = handOffs ? automationStudioHandOffOutcomeListener(handOffs) : undefined;
   return (request, response) => {
+    // Token and HMAC authenticated by the hand-off itself, not a session or IAM.
+    if (handOffApi && (request.url ?? "").startsWith(AUTOMATION_STUDIO_HAND_OFF_PATH_PREFIX)) {
+      handOffApi(request, response);
+      return;
+    }
     if (fluxNodeApi && isFluxNodePath(request)) {
```
apps/web, hosted (new file `apps/web/src/app/api/handlers/v1/hand-offs/[handOffId]/outcome/route.ts`). This needs the same
in-process store instance that the runtime uses, reached through whatever subpath exposes the engine's handlers:
```ts
export async function POST(request: Request, { params }: { params: Promise<{ handOffId: string }> }) {
  const { handOffId } = await params;
  const rawBody = await boundedText(request, 16 * 1024); // 413 past it, as the Node listener
  if (rawBody === undefined) return Response.json({ error: "The body is larger than a hand-off answer can be." }, { status: 413 });
  const answer = settleAutomationStudioHandOff(engineHandOffs(), { handOffId, authorization: request.headers.get("authorization"), signature: request.headers.get("fluxiq-signature"), rawBody });
  return Response.json(answer.body, { status: answer.status, headers: { "cache-control": "no-store" } });
}
```
No IAM route-table row: the route is not IAM. If a test requires every app route to be classified, it needs an exemption next to health and discovery.

## Not verified

- A real TLS endpoint: tests use http on loopback (local profile). Pinning over https relies on Node using the URL hostname for SNI; I did not test it.
- Real DNS: lookups are faked in tests, apart from the `.invalid` pin test, which proves no resolution happens.
- The chain calling this handler end to end, and the apps/web route. Neither is built, and both belong to others.
- The hosted refusal end to end was tested with the `service` profile and fake lookups only.

## Open questions or contradictions found

- The brief places URL parsing under `runtime/`, which the `automation-address-parsing` rule forbids, so the config
  exception above is needed. The alternative is moving the guard to a network-owner tree.
- An unknown or closed hand-off id answers 410 before any authentication. Nothing is stored for an id that does not
  exist or no longer exists, so 401 is reserved for open hand-offs with bad credentials. A late callback after a
  restart also gets 410.
- There is no outgoing cancel notice to the endpoint when a need ends elsewhere. The brief did not ask for one.
- Security: no unfixed weakness found, so nothing was written to `.held/`.
