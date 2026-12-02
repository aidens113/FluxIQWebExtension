import { expect, restartServiceWorker, test } from "../../fixtures/extension-context";
import { standInRun, startStandInServer, type StandInServer } from "./support";

// A person's Stop on a build, in the real side panel. The activity feed names a build of a Flow, not a run, so the panel
// stops what is running: it lists the running FluxNode runs and stops each through the SDK's `stop`. The run's slow step
// is then released, its late result is refused, and nothing it would have saved is kept. What a Core FluxNode run does
// on Stop is proven in Core; see `support/stand-in-fluxnode.ts`.
test("the real sidepanel Stop on a build stops the running FluxNode run and refuses its late result", async ({ extensionSession }) => {
  test.setTimeout(60_000);
  const run = standInRun("fnr-build-stop");
  const projectId = "project.cancel-proof";
  let server: StandInServer | undefined;
  try {
    server = await startStandInServer({ projectId, run, subject: { kind: "build", flowId: "flow.cancel-proof", label: "Build stopped", phase: "building" } });
    await run.started;
    const before = structuredClone(run.saved);
    const port = server.port, page = extensionSession.extensionPage;
    await page.evaluate(async ({ port, projectId }) => chrome.storage.local.set({
      "fluxiq.clientId": "isolated-stop-proof", "fluxiq.session": { clientId: "isolated-stop-proof", token: "isolated-public-test-token", projectId },
      "fluxiq.settings": { gatewayUrl: `ws://127.0.0.1:${port}/client`, coreApiUrl: `http://127.0.0.1:${port}/`, autoReconnect: true, captureMutations: false, captureInputValues: false, captureSnapshots: false }
    }), { port, projectId });
    await restartServiceWorker(extensionSession); await page.reload();
    const stop = page.getByRole("button", { name: "Stop build", exact: true });
    await expect(stop).toBeVisible({ timeout: 15_000 }); await stop.click();
    await expect.poll(() => run.stopRequests.length).toBe(1);
    expect(run.listed).toContain("running");
    expect(await run.finished).toBe("stopped");
    expect(run.stopRequests).toEqual([run.runId]);
    expect(run.executed).toEqual(["slow"]); expect(run.kept).toEqual([]);
    expect(run.saved).toEqual(before);
    await expect(stop).toBeHidden();
    await expect(page.getByText("Build stopped", { exact: true }).first()).toBeVisible();
  } finally {
    await server?.close();
  }
});
