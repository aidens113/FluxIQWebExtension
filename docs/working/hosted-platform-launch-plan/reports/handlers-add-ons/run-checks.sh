#!/usr/bin/env bash
# Narrow checks for handlers-add-ons (t1190), run in turn inside one heavy-gate slot.
O=C:/Users/osrs_/AppData/Local/Temp/claude/s/151142623022/scratchpad/handlers/runs
C="C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQ"
E="C:/Users/osrs_/FluxStuff/fxwork/t1190/!FluxIQWebExtension"
(cd "$C/packages/contracts" && pnpm exec vitest run src/settings src/fluxnode/overrides > "$O/contracts.log" 2>&1; echo "exit $?" >> "$O/contracts.log")
(cd "$C/packages/fluxiq" && node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/runtime/handlers src/runtime/automation-parking src/runtime/parking src/platform/server-settings/registry > "$O/fluxiq.log" 2>&1; echo "exit $?" >> "$O/fluxiq.log")
(cd "$C/packages/sdk" && pnpm exec vitest run src/client/tests/run-overrides.test.ts src/connection/tests/checked-client-settings.test.ts src/define/tests/define-fluxnode.test.ts > "$O/sdk.log" 2>&1; echo "exit $?" >> "$O/sdk.log")
(cd "$E/apps/extension" && node scripts/test-extension.mjs background/add-ons > "$O/addons.log" 2>&1; echo "exit $?" >> "$O/addons.log")
echo done
