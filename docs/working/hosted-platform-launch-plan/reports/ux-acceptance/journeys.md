# ux-acceptance journey specs (draft, written against common.md interfaces)

Each journey becomes one Playwright spec under Core `apps/web/e2e/journeys/` (panel) or extension
`apps/extension/e2e/journeys/` (extension). Every numbered step saves a screenshot to
`test-runs/ux-acceptance/<mode>/<journey>/<NN>-<step>-<width>.png` (extension worktree, ignored) and runs
the per-state checks from coverage-matrix.md (axe, copy lint, focus). Screenshots are reviewed by eye.
No paid model call: Flows run on the scripted model; the site is the company-website realistic scenario
served where the cloud browser can reach it.

## J1 Local owner (mode L)
1. Open the panel; first run shows setup or the signed-in Overview (no key yet: the missing key reads as a
   setup step, never a lock). 2. Add a model key in Settings (fake value; never a real key). 3. Projects:
   create one with a 120-character name; rename; it truncates cleanly at every width. 4. Chats: new, rename,
   search, delete (confirm dialog, Escape cancels). 5. Flows: open the seeded Flow, its graph. 6. Runs: list,
   one detail, a failed run's message reads for a person. 7. Data: preview, export CSV/JSON/NDJSON
   downloads. 8. Security pages; Settings humanness and branding preset. 9. Connect a client page.
10. Sign out, sign in again. Expect: no billing, plans or cloud entries (`/plans` is a 404,
   `cloudEnvironments` false, no "Run in cloud").

## J2 Self-hosted owner and member (mode SH)
1. `/setup` with the setup code claims the owner. 2. Owner invites a member; Mailpit shows one welcome mail
   written for a person, its link sets a password. 3. Member signs in, sees only what members may.
4. Owner forgets password: `/reset`, mail, new password, sign in. 5. Sign out both. Expect: no billing
   entries, no 404 noise in navigation, branding from the self-host settings file shows.

## J3 Service: the full cloud journey (mode SV, owner)
1. Sign up at `/signup`; welcome mail; set password; sign in (count: first screen to Overview).
2. Plans: pick "Dedicated browser"; checkout in test mode (fake provider, then stripe-mock); land back with
   the plan active; usage shows zero.
3. Create a project and save a Flow (scripted model, company-website) or import the seeded Flow.
4. From the Flow row press "Run in cloud" -> `/cloud/run?project=&flow=`; with no cloud browser it creates
   one inline (I-CLOUD-LINK), starting state "Starting your browser" (I-RUN), never an error.
   Count clicks to the live view showing the run moving: target <= 3.
5. Watch: the view is watch-only (no input reaches the browser). 6. Take control: the run shows waiting for
   you (I-PARK), not failed. 7. Hand back: the run resumes from where it waited; no repeated lasting act.
8. Result appears beside the view and on `/runs/[id]`, with the cloud browser labelled as the target.
9. Data page shows the rows; export CSV. 10. Usage shows the browser time; Billing shows an invoice.
11. Cancel at period end: plain wording of what keeps working until when. 12. Export the account, delete it;
   sign-in then refuses with a plain message.
Variants: with no plan, `/cloud/run` shows the plan choice inline and returns to the launch (count clicks);
second tenant never sees the first's cloud browser or run (ids in URLs forged -> plain not-found page).

## J4 Service roles (mode SV, member and billing admin)
Member: can run and watch, cannot see billing or invoices, cannot take control without
`environments:TakeControl` (the button is absent or explains why). Billing admin: sees Plans, Billing,
Usage, invoices, spending limit; cannot open cloud browsers or runs beyond what the policy grants.
Every refusal is a sentence for a person, never a 403 page or an IAM action name.

## J5 Extension (Chrome side panel; Firefox popup)
1. Install the built extension (headed). First open: server choice local, FluxIQ Cloud, self-hosted URL.
2. Choose self-hosted URL of our SV stack; sign in through the panel's own page in a controlled tab (PKCE).
3. Chat: switch project, chats list, send a scripted request; step cards appear with reasoning; the
   permission question shows once at Flow start for a lasting act. 4. "Run in cloud" button opens
   `/cloud/run?project=<current>&flow=<current>` in a tab; count clicks to the live view.
5. Revoke the client from the panel's Connect/Devices page: extension says so plainly and offers sign-in.
6. Reconnect; switch back to local. Widths: side panel 360 and 480; Firefox popup.

## J6 Resilience sweep (every screen, modes L and SV)
Per screen: empty, loading (API delayed 3 s), error (API 500), offline after load, slow 3G, long names,
`scale1k` lists. Expect a kit loading state, a kit error with a retry, an offline notice, no layout break,
no raw error text.

## J7 Keyboard and accessibility sweep
Every screen at 1440 and 390: Tab through all controls, focus ring visible (2px amber, 4px offset), skip
link, dialogs trap and return focus, axe zero serious or critical.
