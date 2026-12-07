# Brief: ux-acceptance (sub-supervisor, Opus)

Goal (user, 2026-12-07): "Test EVERYTHING UI/UX related!!! and test it well." Exercise every screen, state
and journey of the cloud platform MVP in a real, visible browser, look at every screenshot, and turn what is
wrong into precise defects the owning workstream can fix. You test and report; you never edit product code.

Coverage, in all three modes (local panel `node scripts/run-fluxiq-web.mjs`, `self-hosted` and `service` via
`fluxiq-cloud up` in Docker), each as owner, member and billing admin:
- Panel: setup and owner claim, sign-up, welcome mail (Mailpit), set password, sign-in, reset, sign-out,
  re-sign-in; projects; chats (list, new, rename, delete, search); Flows; Runs; Data and export; Security
  (keys, members, invites, SSO); Settings (keys, humanness, branding presets); Connect a client; Plans,
  checkout (fake and stripe-mock), billing, usage, invoices; Environments (create, start, stop, delete);
  the live viewer (watch, take control, hand back); `/cloud/run` (I-CLOUD-LINK) from the panel and from the
  extension's button; run progress and result.
- Extension: Chrome side panel and Firefox popup: install, choose local, FluxIQ Cloud or self-hosted, sign
  in, chat, switch project, chats list, step cards, the start-of-Flow permission question, the "Run in cloud"
  button (opens the panel link with project and Flow), revoke, reconnect.
- Every screen: empty, loading, error, offline and slow network, long names and long lists; widths 1440,
  1280, 768 and 390; keyboard only with visible focus; axe with zero serious or critical findings;
  contrast; the brand tokens (mvp-launch-plan "I2"); every message written for a person (no internal codes,
  no em dashes, no jargon).
- The full journey: a new person signs up, buys a plan in test mode, creates a cloud browser, presses "Run in
  cloud" in the extension, launches a saved Flow from the panel, watches it run live, takes control, hands
  back, gets the result, sees usage and the invoice, cancels, exports and deletes the account.

Method: Playwright headed (visible) runs; screenshots of every screen and state, each opened and reviewed
(the Read tool shows images). Flows use a scripted model and the company-website realistic scenario served
where the cloud browser can reach it. No paid model call. Phase 1 now: baseline on current `dev` (what exists
today), and write the journey specs against the interfaces in common.md. Phase 2: when the lead tells you a
workstream merged, rerun its part. Phase 3: the full journey on the integrated `dev`.

Owns: Core `apps/web/e2e/journeys/**` (new); extension `apps/extension/e2e/journeys/**` (new); their
Playwright configs inside those folders; screenshots under ignored `test-runs/ux-acceptance/`; reports.
Must not touch: any product source; panel-product's per-screen specs in `apps/web/e2e/*.spec.ts`.

Defects: keep `reports/ux-acceptance/defects.md` current, one entry each: screen, steps, expected, actual,
screenshot path, severity (blocker, major, minor, polish), owning workstream by the file ownership in the
briefs. Send each new batch to the lead with SendMessage to `main` as you find it and keep testing; the lead
routes fixes. Security defects go only to `C:/Users/osrs_/FluxStuff/fxwork/.held/ux-acceptance/`.

Read: `briefs/common.md`; the other briefs in this folder (to know owners and what is being built); the
plan's "Journeys And Product Surfaces". Team: about 5 workers (worker for specs and runs, worker-heavy for
the journey harness and Docker wiring).
