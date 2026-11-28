// Journey F1: record, Generate Subflow, run, and watch Runtime Debug.
//
// A task is recorded by demonstration through the real extension and turned
// into a Flow by the panel's Generate Subflow (`recordTaskFlow`, which checks
// the generated graph's shape and provenance). A second browser session on the
// same Core -- whose Scenario Lab has not seen the task done -- runs that Flow
// from the panel under No LLM intervention. The run must succeed, the page must
// then show the scenario's final-state oracle, Core must record no model
// activity, and Runtime Debug must show it: the run row and the Action Log with
// Core's run id, status, action count and attempt rows
// (`assertRuntimeDebugRun`).
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { RunnerFailure } from "../../failure.js";
import { type DemoWorkspaceConfiguration, type DemoWorkspaceState, openFlowInCurrentProject, openProjectInPanel, runDemoFlowFromPanel } from "../../demo-workspace/index.js";
import { assertExpectedFacts, playwrightScenarioFactProbe } from "../../scenario-assertions.js";
import { loadScenarioManifest } from "../../scenarios.js";
import { assertRuntimeDebugRun, type RuntimeDebugAssertion } from "../assertions/index.js";
import { connectExtensionForProject } from "./extension-project.js";
import { shootAfterRun, shootExtensionFirstOpen, shotsDirectory } from "./extension-shots.js";
import { journeyShots } from "./screenshots.js";
import { assertProviderFreeRun, type RunModelActivity } from "./provider-free-run.js";
import { RECORDED_TASKS, type RecordedTask, recordTaskFlow } from "./recorded-task.js";
import { type JourneySession, withJourneyBrowser, withJourneyCore } from "./session.js";
import { photographStatusGallery } from "./status-gallery.js";
import { type StatusShotRecord, watchStatusLine } from "./status-shots.js";
import { type JourneyCheckpoint, journeyTimeline } from "./timeline.js";

export type FirstRunJourneyResult = Readonly<{
  journey: "first_run";
  status: "verified";
  ids: Readonly<{ projectId: string; flowId: string; recordingId: string; runId: string }>;
  activity: RunModelActivity;
  runtimeDebug: RuntimeDebugAssertion;
  /** The chat's status line, as photographed while the run went (`status-shots.ts`); none when the chat showed none. */
  statusShots: readonly StatusShotRecord[];
  checkpoints: readonly JourneyCheckpoint[];
}>;

const FLOW = { flowId: "flow.ui-e2e-first-run", flowName: "UI E2E First Run" } as const;
/** `missing-target` is recorded on the baseline page and run there; its drift is never armed here. */
/** How human the extension acts in the run (0 to 100), so the chat can show the pace it keeps; 0 is no human timing. */
const RUN_HUMANNESS = 40;
const TASK: RecordedTask = RECORDED_TASKS["missing-target"];

/** Records the task's Flow in one browser session and runs it, watched in Runtime Debug, in a second, on one Core. */
export async function runFirstRunJourney(config: DemoWorkspaceConfiguration): Promise<FirstRunJourneyResult> {
  const timeline = journeyTimeline();
  return withJourneyCore(config, async core => {
    const recorded = await withJourneyBrowser(core, { evidenceId: "ui-e2e-first-run-record", scenarioPath: TASK.scenarioPath }, session => recordTaskFlow(session, TASK, FLOW, "first-run"));
    timeline.mark("task-flow-recorded");
    return withJourneyBrowser(core, { evidenceId: "ui-e2e-first-run", scenarioPath: TASK.scenarioPath }, session => firstRunJourney(session, recorded, timeline));
  });
}

async function firstRunJourney(session: JourneySession, recorded: DemoWorkspaceState & { latestRecordingId: string }, timeline: ReturnType<typeof journeyTimeline>): Promise<FirstRunJourneyResult> {
  const { control, panelPage, scenarioPage, evidence, config } = session;
  const manifest = await loadScenarioManifest(config.repositoryRoot, TASK.scenarioId);
  const oracle = TASK.oracle ?? manifest.expected.finalState ?? [];
  if (oracle.length === 0) throw new RunnerFailure("fixture.invalid", "The task's scenario declares no final-state oracle", { details: { reasonCode: "first_run.oracle_missing" } });
  const shots = journeyShots(shotsDirectory(config.workspaceDirectory, "first-run"));
  await connectExtensionForProject(session, recorded);
  await shootExtensionFirstOpen(shots, session.extensionPage);
  await openProjectInPanel(panelPage, config.origin, recorded.projectName, evidence);
  await openFlowInCurrentProject(panelPage, recorded.flowName, evidence);
  await setRunHumanness(session, recorded);
  const statuses = watchStatusLine({ extensionPage: session.extensionPage, directory: path.join(config.workspaceDirectory, "ui-e2e-screenshots", "statuses") });
  let execution: Awaited<ReturnType<typeof runDemoFlowFromPanel>>;
  try {
    execution = await runDemoFlowFromPanel(panelPage, recorded, evidence);
  } finally {
    await statuses.stop();
  }
  const statusShots = await statuses.stop();
  if (execution.status !== "succeeded") {
    throw new RunnerFailure("runtime.behavior", "The recorded Flow did not succeed on the page it was recorded on", { details: { reasonCode: "first_run.not_succeeded", status: execution.status } });
  }
  timeline.mark("run-succeeded");
  await shootAfterRun(shots, session.extensionPage, panelPage);
  const runtimeDebug = await assertRuntimeDebugRun({ page: panelPage, control, projectId: recorded.projectId, runId: execution.runId });
  if (runtimeDebug.code !== "runtime_debug.verified") {
    throw new RunnerFailure("runtime.behavior", "Runtime Debug did not show the run as Core recorded it", { details: { reasonCode: runtimeDebug.code } });
  }
  timeline.mark("runtime-debug-verified", { attemptRows: runtimeDebug.reopenedLog.attemptRows });
  const activity = assertProviderFreeRun(await control.getRunDetail(recorded.projectId, execution.runId));
  await oracleReached(oracle, scenarioPage).catch((error: unknown) => {
    throw new RunnerFailure("runtime.behavior", "The page did not reach its final-state oracle after the run succeeded", { details: { reasonCode: "first_run.oracle_not_reached" }, cause: error });
  });
  timeline.mark("oracle-reached");
  const statusDirectory = path.join(config.workspaceDirectory, "ui-e2e-screenshots", "statuses");
  const gallery = await photographStatusGallery({ extensionPage: session.extensionPage, directory: statusDirectory });
  await writeFile(path.join(statusDirectory, "index.json"), `${JSON.stringify({ run: statusShots, gallery }, null, 2)}
`);
  return {
    journey: "first_run",
    status: "verified",
    ids: { projectId: recorded.projectId, flowId: recorded.flowId, recordingId: recorded.latestRecordingId, runId: execution.runId },
    activity,
    runtimeDebug,
    statusShots,
    checkpoints: timeline.checkpoints,
  };
}

/** Sets the run's humanness on the Flow, as the panel's Flow settings do. Best-effort: a run without it is still the journey. */
async function setRunHumanness(session: JourneySession, recorded: DemoWorkspaceState): Promise<void> {
  const { control, evidence } = session;
  let set = 1;
  try {
    await control.automationStudioCall("update-flow-settings", { projectId: recorded.projectId, flowId: recorded.flowId, flow: { flowId: recorded.flowId, metadata: { humanness: RUN_HUMANNESS } } });
  } catch {
    /* best-effort: a run without the setting is still the journey, and the diagnostic records that it was not set */
    set = 0;
  }
  await evidence.diagnostic("panel", "first-run-humanness", "ui-e2e.first-run.humanness", { humanness: RUN_HUMANNESS, set });
}

/** The oracle's facts, read until they hold: a navigation the run's last press started may still be landing. */
async function oracleReached(oracle: Parameters<typeof assertExpectedFacts>[0], page: JourneySession["scenarioPage"]): Promise<void> {
  const probe = playwrightScenarioFactProbe(page);
  const deadline = Date.now() + 10_000;
  for (;;) {
    try { return await assertExpectedFacts(oracle, probe); }
    catch (error) {
      if (Date.now() >= deadline) throw error;
      await page.waitForTimeout(250);
    }
  }
}
