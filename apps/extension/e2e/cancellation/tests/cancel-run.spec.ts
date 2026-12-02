import { expect, restartServiceWorker, test } from "../../fixtures/extension-context";
import { standInRun, startStandInServer, type StandInServer } from "./support";

// A person's Stop on a run, in the real side panel. The activity feed names the run, so the panel stops exactly that
// FluxNode run through the SDK's `stop` (`POST runs/{runId}/stop`) without listing others; the run does not start its next
// step and the Flow it saved is untouched. What a Core FluxNode run does on Stop is proven in Core; see
// `support/stand-in-fluxnode.ts`.
test("the real sidepanel Stop stops the FluxNode run it names before its next step", async ({ extensionSession }) => {
  test.setTimeout(60_000);
  const run = standInRun("fnr-run-stop");
  const projectId = "project.run-stop-proof";
  let server: StandInServer | undefined;
  try {
    server = await startStandInServer({ projectId, run, subject: { kind: "run", flowId: "flow.run-stop", label: "Run cancelled", phase: "running" } });
    await run.started;
    const before = structuredClone(run.saved);
    const port = server.port, page = extensionSession.extensionPage;
    await page.evaluate(async ({ port, projectId }) => chrome.storage.local.set({
      "fluxiq.clientId": "isolated-run-stop-proof", "fluxiq.session": { clientId: "isolated-run-stop-proof", token: "isolated-public-test-token", projectId },
      "fluxiq.settings": { gatewayUrl: `ws://127.0.0.1:${port}/client`, coreApiUrl: `http://127.0.0.1:${port}/`, autoReconnect: true, captureMutations: false, captureInputValues: false, captureSnapshots: false }
    }), { port, projectId });
    await restartServiceWorker(extensionSession); await page.reload();
    const stop = page.getByRole("button", { name: "Stop run", exact: true });
    await expect(stop).toBeVisible({ timeout: 15_000 }); await stop.click();
    await expect.poll(() => run.stopRequests.length).toBe(1);
    expect(await run.finished).toBe("stopped");
    expect(run.stopRequests).toEqual([run.runId]); expect(run.listed).toEqual([]);
    expect(run.executed).toEqual(["slow"]); expect(run.executed).not.toContain("after");
    expect(run.saved).toEqual(before);
    await expect(stop).toBeHidden();
    await expect(page.getByText("Run cancelled", { exact: true }).first()).toBeVisible();
  } finally {
    await server?.close();
  }
});
