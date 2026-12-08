C="C:/Users/osrs_/FluxStuff/fxwork/t1187/!FluxIQ"
echo "=== CORE commerce+iam-catalog"; cd "$C/packages/fluxiq" && node ../../scripts/vitest-groups.mjs --groups=parallel,real-sql src/platform/commerce src/platform/iam/catalog 2>&1 | grep -E "Test Files|Tests |FAIL|✗|×|Error:|AssertionError|expected" | head -80; echo "core-exit ${PIPESTATUS[0]}"
echo "=== BUILD fluxiq"; cd "$C" && pnpm --filter fluxiq build 2>&1 | tail -5; echo "build-exit ${PIPESTATUS[0]}"
echo "=== WEB"; cd "$C/apps/web" && pnpm exec vitest run src/server/commerce src/app/api/platform/v1/commerce src/app/plans src/lib/app-route-iam "src/app/(panel)/billing" "src/app/(panel)/usage" 2>&1 | grep -E "Test Files|Tests |FAIL|×|Error:|AssertionError|expected" | head -80; echo "web-exit ${PIPESTATUS[0]}"
