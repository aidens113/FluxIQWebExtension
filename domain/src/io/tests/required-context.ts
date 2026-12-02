import assert from "node:assert/strict";
import { jobBoardSaveJobExport, webFluxNodeLane } from "../../tests/web-fluxnode";

/**
 * A saved web Flow's presses, replayed by a FluxNode run, each reach the paired browser through Core's durable
 * gateway bridge once, in order, under a command of its own, with no model call. Synthetic real SQL, service and
 * gateway (`../../tests/web-fluxnode/`); no browser, provider or user data.
 *
 * What this proved before t1114 (a runtime session run in `commandOutcomeMode: "required"`, each press given a
 * service-issued required command context) has no door now: a FluxNode run is the only way into Core's engine, and
 * Core issues no required context to a replay's steps. What remains is proven where it now lives, the FluxNode
 * replay, for both web dispatch owners:
 *
 * - `io`: the client declares its action capability without action types, so the press goes out through the
 *   domain IO's selected session (`../gateway-output-dispatcher.ts`);
 * - `runtime`: the client also declares the action types, as a runtime transport client does.
 */
export async function exerciseRequiredWebDispatch(mode: "io" | "runtime"): Promise<void> {
  const lane = await webFluxNodeLane({ label: `required-web-${mode}`, ...(mode === "runtime" ? { actionTypes: ["web.dom.click", "web.dom.capture_snapshot", "web.browser.navigate"] } : {}) });
  try {
    const { spec, flow } = await jobBoardSaveJobExport(lane, `job-board.save-${mode}`);
    await lane.importFlow(flow, spec);
    // Every press the run sends goes through the bridge's durable path: seen here, then sent as it would be.
    const bridge = lane.fluxiq.programs.automationStudioClientGateway;
    const execute = bridge.executeAction.bind(bridge);
    const bridged: string[] = [];
    Object.defineProperty(bridge, "executeAction", { configurable: true, value: async (...args: Parameters<typeof execute>) => {
      bridged.push(String((args[1] as { actionType?: unknown }).actionType));
      return await execute(...args);
    } });
    const { result } = await lane.run({ name: spec.name, inputs: {} });
    assert.equal(result.status, "achieved", JSON.stringify(result));
    assert.equal(result.path, "replayed");
    assert.equal(result.cost.calls, 0);
    assert.deepEqual(lane.asked, [], "a replay asks no model");
    const presses = lane.commands.filter((command) => command.actionType === "web.dom.click");
    assert.deepEqual(presses.map((command) => command.parameters.selector), ["#search", "#save-1"]);
    assert.equal(new Set(presses.map((command) => command.commandId)).size, 2, "each press is a command of its own");
    assert.equal(bridged.filter((actionType) => actionType === "web.dom.click").length, 2, "each press went through the durable gateway bridge");
    assert.deepEqual(lane.page.state.saved, ["analyst"], "the saved job is the first one listed, saved once");
  } finally {
    await lane.close();
  }
}
