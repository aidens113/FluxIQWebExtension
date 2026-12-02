# core-integrations-ops report

## Outcome
Done. All files below are under Core `docs/`.

## What changed and why
- `integrations/automation-studio-importing-repos.md`: rewritten as a short page ("Recording Domains And Importer Internals"). Says environments plug in through `defineEnvironment` (links the guide), that `registerEnvironment` compiles into six registrations, that `registerRecordingDomain` still exists as the layer underneath, and keeps the mining layers, storage layout and native-runtime trust notes. The 29-error examples and the visual-frame/descriptor sections are gone.
- `integrations/client-gateway-websocket.md`: intro reframed as the transport behind `createEnvironmentClient`; client setup replaced by one complete checked environment-client example; `allowUnencryptedConnection` stated as in common.md; the hand-written `FluxIQAutomationStudioWebSocketClient` example and the direct `registerRecordingDomain` / `createRecording` examples removed; six task ids removed. Wire-format sections kept.
- `operations/self-hosting.md`: "What Runs Where" no longer says the extension is the only client; new "Connect A Client" section (SDK `url` and credential, Node key chain, browser entry, paired client, environment client, links to `connecting-to-servers.md` and `sdk-connect.md`); keys, settings and projects live in the panel; origin allowlist and discovery wording made client-neutral.
- `operations/data-and-state.md`: seven em dashes removed; "element" to "node" in the state-rendering paragraphs, with a note that the coordinate kinds are for environments with a scrolling document.
- `operations/automation-studio-legacy-retirement.md`: "Web" heading to "Panel"; one sentence that Flows run only through FluxNode runs.
- `operations/cloud-portability.md`: downstream "browser product" wording replaced with environment clients; links the new Self-Hosting section.
- `operations/automation-studio-adaptive-release-checklist.md`: "web workbench" to "panel workbench".
- `programs/global-programs.md`: two task ids removed; "paired browser" to "paired client"; the Automation Studio section ("central authoring program", "not ported yet") replaced with its current role (panel program that shows and manages; never starts builds or runs).
- `operations/automation-studio-scale-certification.md`, `operations/quality-and-security.md`: swept, no edits. Their "browser" and downstream mentions are about panel UI performance and the real downstream build cache.

## Code checks behind "removed" / "still exists"
- `registerRecordingDomain` still exists: `packages/fluxiq/src/framework/automation-service/service.ts:1110`, and `register-environment.ts:57` calls it. So the importer page was reframed, not declared gone.
- `FLUXIQ_HOST_MODULE` exists (`server/cli/run-dev.ts`); `mining-runs` storage path exists (`service/paths/recording.ts`); `inspect-legacy-retirement` and `seal-legacy-writes` exist (`api-contracts/automation/endpoints.ts`).
- Removed from the importer page with no code check: the descriptor, visual-frame and importer-SDK manifest example sections. I did not verify those APIs are gone; I dropped them because the environment definition replaces the path. `AutomationStudioNativeNodeRuntime` still exports (importer-sdk.ts), so a future reader may want a checked example.
- `FluxIQAutomationStudioWebSocketClient.createRecording` still exists (`client-gateway-websocket/src/automation-studio.ts:39`); I kept it only as a one-line mention.

## Commands run and observed
- `node .../check-docs.mjs core-integrations-ops <all ten files>` -> `blocks checked: 3; skipped (nocheck): 0` / `typecheck: PASS`.
- Grep for task ids and U+2014 over the ten files: no hits.
- Relative-link check over the five files I linked from: nothing missing (`defining-an-environment.md` and `connecting-to-servers.md` now exist). Anchors `#origin-allowlist` and `#connect-a-client` exist.

## Not verified
- Rest of `self-hosting.md` text not read (lines ~210-620); only extension wording found by grep was changed.
- `adaptive-release-checklist` line "recordings remain optional evidence" was left as is; recordings are now on by default (see open questions).
- The two changing things (run ending status, starting-screen recording): not described anywhere in my files, so nothing to list.
- Process slip: I ran one `sed -i` on `self-hosting.md` (four ASCII word swaps in the settings table and discovery line) against the file-tools-only rule. Content is plain ASCII.

## Open questions
- `adaptive-release-checklist.md`: "Verify recordings remain optional evidence and do not directly create Flow change proposals" may now conflict with recordings joining the offline suite by default. Needs the owner's call.
- `docs/architecture/automation-studio/client-gateway.md` still documents chat-command tables; not mine.
