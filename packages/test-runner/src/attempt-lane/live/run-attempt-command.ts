import { createHash, randomBytes } from "node:crypto";
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_LLM_MODEL, llmProviderForModel, resolveScenarioWorkflow, type AttemptStandIn } from "@fluxiq-web-extension/test-contracts";
import type { LabCommand } from "../../commands.js";
import { captureBrowserWindows } from "../../extension-chat-check/index.js";
import { loadCreatedFlowRequest, resetScenarioLab, type CreatedFlowRequest } from "../../flow-lane/index.js";
import { armScenarioVariant } from "../../lab-control/index.js";
import { resolveLabPaths } from "../../lab-instance/index.js";
import { countSteps, LabRunRecord } from "../../lab-runs/index.js";
import { beginLiveLlmRun, ensureLiveLlmSecretKey, type LiveLlmRun } from "../../live-llm/index.js";
import { assertRealisticScenarios } from "../../realistic-scenarios/index.js";
import { loadScenarioManifest } from "../../scenarios.js";
import type { AttemptOutcome, AttemptTask } from "../driver.js";
import type { PersonHandOff } from "../../person-simulation/index.js";
import { attemptReportRow, laterAttemptNotes, renderAttemptReport } from "../report.js";
import { runAttemptSeries } from "../run-attempt-series.js";
import { SCRIPTED_MODEL_FORM_ENV, scriptedModelChildEnvironment, scriptedModelKey, scriptedModelScriptFor, startScriptedModelServer, type ScriptedModelServer } from "../scripted-model/index.js";
import { attemptCacheShare, AttemptProofStuck, guardViolationLines, AttemptScriptRefused, attemptSpeed, attemptSpeedLines, openLiveAttemptSession, restartAttemptCore, type AttemptCacheShare, type AttemptCoreRestart, type AttemptSpeed, type LiveAttemptSession } from "./attempt/index.js";
import { partialSeries } from "./partial-series.js";
import { attemptPersonFor } from "./attempt-person.js";
import { attemptBalanceFailures } from "./balance-failures.js";
import { attemptModelHeader } from "./report-model-header.js";
import { attemptModelRecord } from "./model-record.js";
import { attemptCanGoOn } from "./can-go-on.js";
import { liveAttemptDriver, type LiveAttemptEnded } from "./live-driver.js";
import { attemptResultLine } from "./result-line.js";
import { readAttemptOverhead } from "../overhead/index.js";
import { offlineSourceFingerprint } from "../scoreboard/index.js";
import { readRecordedArtifact, recordedModelSide, type ReplayDivergence } from "../../recorded-attempt-replay/index.js";
import { awaitPanelAnswerTurn } from "./panel-answer-port.js";
import { writePaidAttemptBundle } from "./paid-attempt-bundle.js";
import { writeFlowChart } from "../../flow-chart/index.js";
import { writeUnscoredAttemptEvidence, type ScoredAttempt } from "./unscored-attempt-evidence.js";
import { AttemptCostReporter } from "./cost-progress/index.js";

type AttemptCommand = Extract<LabCommand, { command: "attempt" }>;

export type AttemptCommandInput = {
  command: AttemptCommand;
  repositoryRoot: string;
  fluxiqRepositoryRoot: string;
  /** The Lab's resolved environment, with a scripted run's scrubbed already. */
  environment: NodeJS.ProcessEnv;
  /** The run's own arguments, which a live run's Core reads its model, mode and ceiling from. */
  argv: readonly string[];
  log?: (line: string) => void;
};

/** What a scripted run stands in for: a model's choices, and the calls, tokens and dollars its made-up usage comes to. */
const SCRIPTED_MODEL_STAND_INS: readonly AttemptStandIn[] = Object.freeze(["model", "spend"]);

/** The script form whose second attempt is a press of Run again (header of `runAttemptCommand`). */
const RUN_AGAIN_FORM = "run-again";

/** An attempt's own default budget, as a scripted run's Core is told it (`../../live-llm/cost-ceiling-env.ts`), so a scripted attempt is held to what a person's is. */
const SCRIPTED_BUDGET_USD = "5";

/** The same name as a run's (`run-scenario.ts`), which is what the spend ledger selects a paid run's folder by. */
function attemptRunId(now: number): string {
  return `run-${now.toString(36)}-${randomBytes(4).toString("hex")}`;
}

/** How the run reaches a model: a scripted server and its fake key, or a real one planned and guarded as any live run is. */
type ModelSide = {
  environment: NodeJS.ProcessEnv;
  args: readonly string[];
  standIns: readonly AttemptStandIn[];
  authorize: (session: Parameters<Parameters<typeof openLiveAttemptSession>[0]["authorize"]>[0], control: Parameters<Parameters<typeof openLiveAttemptSession>[0]["authorize"]>[1]) => Promise<void>;
  server?: ScriptedModelServer;
  live?: LiveLlmRun;
  configuredModel?: string;
  replay?: () => { divergence: ReplayDivergence | null; logicalCalls: number; externalUsd: 0; complete: boolean };
};

async function scriptedSide(input: AttemptCommandInput, evidence: string, log: (line: string) => void): Promise<ModelSide> {
  const key = scriptedModelKey();
  const server = await startScriptedModelServer({
    script: scriptedModelScriptFor(input.command.taskId, input.environment[SCRIPTED_MODEL_FORM_ENV]),
    key,
    logDirectory: path.join(evidence, "model"),
    onCall: (call) => log(`[attempt] model request ${call.kind} ${call.ordinal}${call.answered ? "" : ` REFUSED: ${call.refused}`}`),
  });
  const model = DEFAULT_LLM_MODEL;
  return {
    server, standIns: SCRIPTED_MODEL_STAND_INS, configuredModel: model,
    environment: scriptedModelChildEnvironment(input.environment, server.origin),
    args: ["--llm-max-cost-usd", SCRIPTED_BUDGET_USD, "--llm-model", model],
    authorize: async (topology, control) => {
      if (!topology.authorizationPassword) throw new Error("The isolated Core published no account password to install the key with");
      const installed = await ensureLiveLlmSecretKey(control, { secretValue: key, authorizationPassword: topology.authorizationPassword, ...(topology.authorizationPin ? { authorizationPin: topology.authorizationPin } : {}), model, provider: llmProviderForModel(model) });
      if (installed.created) await control.reauthenticate();
    },
  };
}

/** `--authoring-mode VALUE` was a flag of the removed build modes; Core no longer takes it, so the Lab's own flag is not passed on. */
function withoutAuthoringMode(argv: readonly string[]): readonly string[] {
  return argv.flatMap((value, index) => (value === "--authoring-mode" || argv[index - 1] === "--authoring-mode" ? [] : [value]));
}

async function liveSide(input: AttemptCommandInput, llm: Extract<AttemptCommand["model"], { kind: "live" }>["llm"]): Promise<ModelSide> {
  const live = await beginLiveLlmRun({ profile: llm, repositoryRoot: input.repositoryRoot, environment: input.environment, targetMode: "isolated", costCeilingSources: { args: input.argv, environment: input.environment } });
  live.assertChatBuildable();
  return {
    live, standIns: [], environment: input.environment, args: withoutAuthoringMode(input.argv),
    authorize: (topology, control) => live.chatBuildAuthorizer(control, topology)(),
  };
}

/**
 * The picture of what a person sees, with the answer turn scrolled into the panel. It never decides the proof. It is
 * taken once the panel has drawn the attempt's answer turn, or has drawn none in the panel's draw window, as a person
 * reading the chat would see it; how long the turn took to draw, or that it never did, is kept in
 * `answer-turn-wait.json` (t897: read at once, every replay's turn read as none).
 */
async function pictureOfAnswer(session: LiveAttemptSession, ended: LiveAttemptEnded, evidence: string, log: (line: string) => void): Promise<void> {
  const file = path.join(evidence, "answer-turn.jpg");
  const drawn = await awaitPanelAnswerTurn(session.browser, ended.outcome.attempt.attemptId);
  await writeFile(path.join(evidence, "answer-turn-wait.json"), JSON.stringify({ drawnAfterMs: drawn.drawnAfterMs, waitedMs: drawn.waitedMs }, null, 2));
  log(drawn.drawnAfterMs === null ? `[attempt] the panel drew no answer turn in ${Math.round(drawn.waitedMs / 1000)} s` : `[attempt] the panel drew the answer turn ${drawn.drawnAfterMs} ms after the attempt was read as ended`);
  const page = session.browser.panel?.page ?? session.browser.control;
  await page.evaluate(({ attemptId, viaViews }) => {
    const current = globalThis as unknown as Window & { chrome?: { extension: { getViews(): Window[] } } };
    const panel = viaViews ? current.chrome?.extension.getViews().find((view) => view !== (current as Window) && view.location.pathname === "/sidepanel/index.html") : current;
    Array.from(panel?.document.querySelectorAll("li.answer-turn") ?? []).find((turn) => turn.getAttribute("data-attempt-id") === attemptId)?.scrollIntoView({ block: "start" });
  }, { attemptId: ended.outcome.attempt.attemptId, viaViews: session.browser.panel?.page === undefined }).catch(/* best-effort: a picture never decides the run */ () => undefined);
  await new Promise((resolve) => setTimeout(resolve, 500));
  const taken = await captureBrowserWindows(session.browser.browser, session.browser.profileDir);
  if (taken.bytes) {
    await writeFile(file, taken.bytes);
    log(`[attempt] the picture of the answer is ${file}`);
  } else log(`[attempt] no picture of the answer: ${taken.reason ?? "the capture gave nothing"}`);
  await writeFile(path.join(evidence, "answer-turn.json"), JSON.stringify(drawn.dom, null, 2));
}

/** What the run keeps of each attempt as it ends: the ending, the cache share of its own steps, and the model calls it made by kind. */
type AttemptKept = { ended: LiveAttemptEnded; cache: AttemptCacheShare; speed: AttemptSpeed; modelCalls: Record<string, number> | null; handOffs: readonly PersonHandOff[] };

const subtracted = (now: Readonly<Record<string, number>>, before: Readonly<Record<string, number>>): Record<string, number> => Object.fromEntries(Object.entries(now).flatMap(([kind, count]) => (count > (before[kind] ?? 0) ? [[kind, count - (before[kind] ?? 0)]] : [])));

/**
 * `lab attempt`: a task's exploring attempt and then deterministic ones (`--attempts N`, default 4), started
 * from the real chat, followed to each ending, scored on `answerVerdict` and the double-act
 * oracle, with the evidence kept.
 *
 * **The attempts are one workspace, one thread and one site, never reseeded between them.**
 * The second is the same words typed into the same thread: that is what a person with the
 * panel open does, the second turn sits under the first where the two can be compared, and a
 * thread's reads are what follow it. It is judged against what the first left.
 *
 * **Run again, with the form `run-again`.** The second attempt is a press of Run again on the first's answer, as
 * a person makes it, and not the words typed again: what a person asks to be done again. It is judged on what they
 * asked for, again (`judgeAskedAgain`): a count may move again, a control already as asked stays as it is, and a
 * toggle pressed off is wrong. Its line says which each act was.
 *
 * **A Core restart between them, with `--restart-between`.** Core is stopped and started again on the same ports and
 * stores once attempt 1 has ended, and the browser comes back as a person's does (`./attempt/restart-core.ts`): what
 * says attempt 2 works the day after attempt 1, with the real domain and service together. What the restart looked
 * like is in `attempt.json` as `restartedBetween`.
 *
 * Exits 0 only when every attempt asked for ran and answered right, and each later one was proven to
 * start from the one before. The status is `passed` only then, and only with two or more attempts: one
 * attempt (`--attempts 1`) is a diagnosis, and ends `diagnosis_only` however well it went. A proof that stopped waiting or a request the script did
 * not expect says so and exits 1: neither is a judgement of the attempt.
 */
export async function runAttemptCommand(input: AttemptCommandInput): Promise<number> {
  const { command, repositoryRoot, fluxiqRepositoryRoot } = input;
  assertRealisticScenarios([command.scenarioId], "lab attempt");
  const log = input.log ?? ((line: string) => { process.stderr.write(`${line}\n`); });
  const paths = resolveLabPaths(repositoryRoot, input.environment);
  const scenario = await loadScenarioManifest(repositoryRoot, command.scenarioId, paths.scenarioLabDist);
  const request: CreatedFlowRequest = await loadCreatedFlowRequest({ repositoryRoot, scenarioLabDist: paths.scenarioLabDist, scenarioId: command.scenarioId, taskId: command.taskId });
  const workflow = resolveScenarioWorkflow(scenario, { ...(request.workflowId === undefined ? {} : { workflowId: request.workflowId }), ...(request.variantId === undefined ? {} : { variantId: request.variantId }) });
  if (command.model.kind === "scripted") scriptedModelScriptFor(command.taskId, input.environment[SCRIPTED_MODEL_FORM_ENV]);
  if (command.model.kind === "recorded") {
    const admitted = await readRecordedArtifact(command.model.artifact);
    if (admitted.taskId !== command.taskId || admitted.scenarioId !== command.scenarioId) throw new Error("recorded_task_identity_changed");
  }
  const planned = command.model.kind === "live" ? await liveSide(input, command.model.llm) : undefined;
  if (command.dryRun) {
    process.stdout.write(`${JSON.stringify({ status: "ready", providerCallCount: 0, lane: "attempt", entry: "chat", task: request.task.id, attempts: command.attempts, restartBetween: command.restartBetween === true, model: command.model.kind, live: planned?.live?.describe() ?? null })}\n`);
    return 0;
  }
  const startedAt = new Date().toISOString();
  const runId = attemptRunId(Date.now());
  const evidence = path.join(paths.runsDirectory, "attempts", runId);
  await mkdir(evidence, { recursive: true });
  const [coreSource, extensionSource] = await Promise.all([offlineSourceFingerprint(fluxiqRepositoryRoot), offlineSourceFingerprint(repositoryRoot)]);
  await writeFile(path.join(evidence, "source.json"), JSON.stringify({ core: coreSource, extension: extensionSource }, null, 2));
  await writeFile(path.join(evidence, "oracle.json"), JSON.stringify({ taskId: request.task.id, digest: createHash("sha256").update(JSON.stringify({ request, expected: workflow.expected })).digest("hex") }, null, 2));
  const side: ModelSide = planned ?? (command.model.kind === "recorded" ? await recordedModelSide({ artifact: command.model.artifact, taskId: command.taskId, scenarioId: command.scenarioId, environment: input.environment }) : await scriptedSide(input, evidence, log));
  const modelRecord = { ...(side.replay ? { provider: "recorded" } : attemptModelRecord(side.live)), ...(side.configuredModel ? { configuredModel: side.configuredModel } : {}) };
  const labRun = side.live ? await LabRunRecord.open({ environment: input.environment, runId, startedAt, scenarioId: scenario.id, work: request.task.id, workflowId: request.workflowId, variantId: request.variantId, bundlePath: path.resolve(paths.runsDirectory, runId), repositoryRoot }) : undefined;
  if (side.live && labRun?.stepsDirectory) side.live.readStepLogFrom(labRun.stepsDirectory);
  const stepsDirectory = labRun?.stepsDirectory ?? path.join(evidence, "steps");
  const costs = side.live ? new AttemptCostReporter(stepsDirectory, log) : undefined;
  let session: LiveAttemptSession | undefined;
  const kept = new Map<number, AttemptKept>();
  const scored = new Map<number, ScoredAttempt>();
  /** Set once the task is resolved, so a run that stops can still build the series of the attempts that ended. */
  let ranTask: AttemptTask | undefined;
  let stepsSoFar = 0;
  let callsSoFar: Readonly<Record<string, number>> = {};
  let exitCode = 1;
  let restarted: AttemptCoreRestart | undefined;
  let verdict = "failed";
  let personAnswerFailure: Error | undefined;
  /** The whole attempt record is written: a later throw leaves it as it is. */
  let recorded = false;
  try {
    session = await openLiveAttemptSession({
      repositoryRoot, fluxiqRepositoryRoot, runsDirectory: paths.runsDirectory, runId, seed: scenario.seed, startPath: scenario.startPath,
      environment: side.environment, args: side.args, stepLogDirectory: stepsDirectory, startupLogsDirectory: path.join(evidence, "startup-logs"),
      ...(command.humanness === undefined ? {} : { humanness: command.humanness }),
      authorize: side.authorize, log,
    });
    const opened = session, startUrl = `${opened.topology.scenarioOrigin}${scenario.startPath}`;
    const person = await attemptPersonFor({
      control: opened.control, projectId: opened.projectId, context: opened.browser.context, scenarioOrigin: opened.topology.scenarioOrigin, runToken: opened.topology.allocation.controllerToken,
      scenarioId: scenario.id, scenarioLabDist: paths.scenarioLabDist, workflowId: workflow.workflowId, variantId: workflow.variant?.id,
      task: request.task.personCheck, permissionPoint: request.task.permissionPoint, panel: opened.browser.panel, log,
    });
    const live = liveAttemptDriver({
      control: opened.control, session: opened.browser, projectId: opened.projectId, origin: opened.topology.scenarioOrigin, runToken: opened.topology.allocation.controllerToken,
      resetSite: async () => {
        await resetScenarioLab(opened.topology.scenarioOrigin, opened.topology.allocation.controllerToken);
        // A task named on a variant runs on that variant: the reset puts the site back to its baseline, so arm it again.
        if (workflow.variant) await armScenarioVariant(opened.topology.scenarioOrigin, opened.topology.allocation.controllerToken, scenario.id, workflow.variant);
        await opened.browser.scenario.goto(startUrl, { waitUntil: "domcontentloaded" });
      },
      send: opened.send,
      progress: async () => {
        await costs?.poll();
        if (person.answerFailure) {
          personAnswerFailure = person.answerFailure;
          throw personAnswerFailure;
        }
        const refused = side.server?.refusals()[0]?.refused;
        return { marker: `${await countSteps(stepsDirectory)} steps`, ...(refused ? { refused } : {}) };
      },
      standIns: side.standIns,
      person,
      log,
      ...(input.environment[SCRIPTED_MODEL_FORM_ENV] === RUN_AGAIN_FORM ? { later: "run_again" as const } : {}),
      onEnded: async (attempt) => {
        await costs?.finish(attempt.ordinal);
        const folder = command.attempts === 1 ? evidence : path.join(evidence, `attempt-${attempt.ordinal}`);
        await mkdir(folder, { recursive: true });
        // Kept first: a picture that fails must not lose what the attempt was and what it spent.
        const cache = await attemptCacheShare(stepsDirectory, stepsSoFar);
        // Where its time went, from the same steps (task speed S0).
        const speed = await attemptSpeed(stepsDirectory, stepsSoFar);
        stepsSoFar = await countSteps(stepsDirectory);
        const calls = side.server?.counts() ?? null;
        kept.set(attempt.ordinal, { ended: attempt, cache, speed, modelCalls: calls && subtracted(calls, callsSoFar), handOffs: person.snapshotOf(attempt.ordinal)?.handOffs ?? [] });
        callsSoFar = calls ?? {};
        await writeFile(path.join(folder, "site.json"), JSON.stringify(attempt.site, null, 2));
        // What the Lab's person did at each check this attempt handed it, or nothing where the scenario declares none.
        await writeFile(path.join(folder, "person-hand-offs.json"), JSON.stringify(person.snapshotOf(attempt.ordinal) ?? null, null, 2));
        await pictureOfAnswer(opened, attempt, folder, log);
        // This attempt's Flow as it stands now (the saved Flow, or the newest draft), from the shared step files; it never fails or holds up the attempt.
        const chart = await writeFlowChart(folder, { runDirectory: evidence, stepsDirectory, evidenceDirectory: folder, attempt: attempt.ordinal, saved: attempt.outcome.saved?.flowId !== undefined }).catch((failed: unknown) => `Flow chart: not written (${failed instanceof Error ? failed.message : String(failed)})`);
        log(`[attempt] attempt ${attempt.ordinal} ${chart}`);
      },
    });
    // Each attempt's score is kept as it ends, so a series that ends early still keeps what its earlier attempts were judged to be.
    const task = { scenario, request, workflow };
    ranTask = task;
    const driver = { ...live, run: async (...args: Parameters<typeof live.run>) => {
      const ran = await live.run(...args);
      // The model calls the step log attributes to this attempt that Core's record leaves out (the chat's reading of the instruction) and the judge, by the steps it logged between the attempts.
      const speed = kept.get(args[1])?.speed;
      const outcome: AttemptOutcome = speed ? { ...ran, modelCalls: { interpretation: speed.interpretationCalls, judge: speed.judgeCalls } } : ran;
      scored.set(args[1], { outcome, row: attemptReportRow(task, outcome) });
      return outcome;
    } };
    const series = await runAttemptSeries({
      task, driver, attempts: command.attempts, between: "as_left",
      mayGoOn: async (outcome) => attemptCanGoOn(outcome, (await attemptBalanceFailures(stepsDirectory)).length > 0),
      ...(command.restartBetween ? { beforeLater: async () => { restarted = await restartAttemptCore({ topology: opened.topology, control: opened.control, browser: opened.browser, projectId: opened.projectId, log }); } } : {}),
    });
    const rows = series.series.rows.map((row) => {
      const hit = kept.get(row.attempt)?.cache.hitPercent ?? null;
      return hit === null ? row : { ...row, cacheHitPercent: hit };
    });
    const startedFrom = (attempt: number): boolean | undefined => (attempt > 1 ? series.continuations[attempt - 2]?.held : undefined);
    const told = series.outcomes.map((outcome, index) => {
      const row = rows[index]!, keeping = kept.get(row.attempt)!, attempt = keeping.ended.outcome.attempt;
      return { row, answer: outcome.answer, attempt, saved: keeping.ended.outcome.saved ?? null, replay: keeping.ended.outcome.replay ?? null, budgetUsd: attempt.budget.usd, cache: keeping.cache, speed: keeping.speed, actsWithNoRow: attempt.actsWithNoRow ?? 0, modelCalls: keeping.modelCalls, personHandOffs: keeping.handOffs, startedFrom: outcome.startedFrom, site: keeping.ended.site, ...(outcome.askedAgain ? { askedAgain: outcome.askedAgain } : {}) };
    });
    // Each attempt's browser calls beside the saved Flow's, from the run's step folders alone (no model call).
    const overheads = await readAttemptOverhead(stepsDirectory);
    const lines = told.map(({ row, answer, attempt, askedAgain }) => attemptResultLine({ row, answer, status: attempt.status, waitingFor: attempt.waitingFor, actsWithNoRow: attempt.actsWithNoRow, startedFromFirst: startedFrom(row.attempt), askedAgain, overhead: overheads.find((entry) => entry.attempt === row.attempt) }));
    const { continuations } = series;
    const notRun = series.stoppedShort === undefined ? [] : [`Attempt ${told.length + 1} did not run: ${series.stoppedShort}.`];
    const restartWords = restarted ? [`Core restarted between the attempts: the extension connected again after ${Math.round(restarted.reconnectedAfterMs / 1000)} s, the model key read ${restarted.modelKey}, and the chat ${restarted.panel === "carried_on" ? "carried on by itself" : `was opened again (it stood at ${restarted.panelBefore})`}.`] : [];
    const notProven = continuations.filter((proof) => !proof.held).map((proof) => `That attempt ${proof.toAttempt} started from attempt ${proof.fromAttempt}'s saved work is refused: ${proof.refused.join(", ")}.`);
    const deterministicNotes = laterAttemptNotes(series.series);
    const diagnosisOnly = command.attempts === 1;
    const report = renderAttemptReport({ ...series.series, rows }, overheads);
    const speedLines = told.flatMap(({ row, speed }) => attemptSpeedLines(row.attempt, speed));
    // How each replay of the saved Flow was checked, from Core's own record of it (t897): why a replay was judged is otherwise said nowhere.
    const replayLines = told.flatMap(({ row, replay }) => replay === null ? [] : [replay.stood ? `Replay of attempt ${row.attempt}: stood on its record, no judge asked.` : `Replay of attempt ${row.attempt}: judged, because it deviated from the accepted run: ${replay.deviation}.`]);
    await writeFile(path.join(evidence, "attempt.json"), JSON.stringify(command.attempts === 1 ? { ...modelRecord, ...told[0] } : { ...modelRecord, attempts: told, series: { ...series.series, rows }, continuations, deterministic: series.series.deterministic, stoppedShort: series.stoppedShort ?? null, reseededBetween: false, ...(command.restartBetween ? { restartedBetween: restarted ?? null } : {}) }, null, 2));
    recorded = true;
    await writeFile(path.join(evidence, "attempt-report.txt"), `${[attemptModelHeader(modelRecord), report, ...restartWords, ...lines, ...notRun, ...notProven, ...(diagnosisOnly ? ["Diagnosis only: one attempt asked for, so no deterministic run was tried and this is never a pass."] : []), ...replayLines, ...speedLines].join("\n")}\n`);
    // A wait for a person with none coming is a proof that did not finish, however good what it held so far.
    const allRight = told.length === command.attempts && told.every(({ answer, attempt }) => answer.verdict === "right" && attempt.status !== "waiting_for_person") && continuations.every((proof) => proof.held);
    // One attempt never proves the loop: it is a diagnosis, and its status must not read as a pass.
    verdict = !allRight ? "failed" : diagnosisOnly ? "diagnosis_only" : "passed";
    if (side.live) await writePaidAttemptBundle({ runsDirectory: paths.runsDirectory, runId, startedAt, verdict, plan: side.live.describe().authorized, spentUsd: told.reduce((sum, { attempt }) => sum + attempt.spend.usd, 0), stepsDirectory });
    exitCode = allRight ? 0 : 1;
    for (const line of [...restartWords, ...lines, ...notRun, ...notProven, ...deterministicNotes]) process.stdout.write(`[attempt] ${line}\n`);
    const last = told.at(-1)!;
    process.stdout.write(`${JSON.stringify({ status: verdict, task: last.row.taskId, answerVerdict: last.row.answerVerdict, ended: last.attempt.status, live: last.row.live, standIns: last.row.standIns, ...(command.attempts === 1 ? {} : { attempts: told.map(({ row, attempt }) => ({ attempt: row.attempt, answerVerdict: row.answerVerdict, ended: attempt.status, path: row.path, flowId: attempt.flowId ?? null, continuation: row.attempt > 1 ? continuations[row.attempt - 2] ?? null : null, calls: row.calls, ms: row.ms })), continuations, deterministic: series.series.deterministic, deterministicNotes, reseededBetween: false, restartedBetween: command.restartBetween === true }), evidence })}\n`);
  } catch (error) {
    // An attempt that ended was paid for: what it was, what it cost and the ledger's line are kept whatever ended the series, a stuck follow, a refused request or a throw.
    // A stuck or refused follow also says which attempt did not start or end; any other throw happened after its attempt ended.
    verdict = "failed";
    const personFailed = personAnswerFailure !== undefined && error === personAnswerFailure;
    const stopped = error instanceof AttemptProofStuck || error instanceof AttemptScriptRefused || personFailed;
    const paid = side.live ? { runsDirectory: paths.runsDirectory, runId, startedAt, plan: side.live.describe().authorized, stepsDirectory } : undefined;
    // An attempt the run typed and followed has started, however it ended: a refused request is not "did not start".
    const refusal = side.server?.refusals()[0];
    // Built inside the write, so a failure here is reported as the evidence's own and never replaces the error that stopped the run.
    const said = await Promise.resolve().then(async () => {
      const slice = stopped ? await attemptSpeed(stepsDirectory, stepsSoFar) : undefined;
      const loggedSteps = stopped ? (await countSteps(stepsDirectory)) - stepsSoFar : 0;
      const started = error instanceof AttemptScriptRefused || personFailed ? { started: { loggedSteps, interpretationCalls: slice?.interpretationCalls ?? 0, ...(refusal ? { refusal: { kind: refusal.kind, ordinal: refusal.ordinal } } : {}) } } : {};
      const didNotEnd = stopped ? { ordinal: Math.max(0, ...kept.keys()) + 1, ...(error instanceof AttemptProofStuck ? { attempt: error.attempt } : {}), ...started } : undefined;
      // The attempts that ended and were scored are still a series: their rows, continuations and deterministic summary are kept, whatever stopped the rest.
      const partial = recorded ? undefined : partialSeries({ task: ranTask, scored, asked: command.attempts, cacheHitPercent: (attempt) => kept.get(attempt)?.cache.hitPercent ?? null });
      return writeUnscoredAttemptEvidence({ evidence, model: modelRecord, overhead: await readAttemptOverhead(stepsDirectory), attempts: command.attempts, kept, error, recorded, scored, ...(partial ? { series: partial } : {}), ...(didNotEnd ? { didNotEnd } : {}), ...(paid ? { paid } : {}) });
    }).catch((failed: unknown) => `its evidence could not be written: ${failed instanceof Error ? failed.message : String(failed)}`);
    if (!stopped) {
      process.stdout.write(`[attempt] ${command.taskId}: the run failed, and ${said}; evidence ${evidence}\n`);
      throw error;
    }
    process.stdout.write(`[attempt] ${command.taskId}: ${said}\n`);
    const message = error instanceof Error ? error.message : String(error);
    const words = error instanceof AttemptProofStuck ? `the proof stopped waiting, and the attempt was not judged: ${error.stood}` : personFailed ? `the Lab could not deliver the person's answer, so the attempt was not judged: ${message}` : `the script refused a request, so the attempt was not judged: ${message}`;
    process.stdout.write(`[attempt] ${command.taskId}: ${words}\n`);
    process.stdout.write(`${JSON.stringify({ status: "not_judged", task: command.taskId, why: personFailed ? "LabPersonAnswerFailed" : error instanceof Error ? error.name : "Error", evidence })}\n`);
    if (session) await captureBrowserWindows(session.browser.browser, session.browser.profileDir).then((taken) => (taken.bytes ? writeFile(path.join(evidence, "stopped.jpg"), taken.bytes) : undefined)).catch(/* best-effort: a picture never decides the run */ () => undefined);
  } finally {
    // The Flow as it stands, drawn from the step files before the run ends, whatever ended it; it never fails or holds up the run.
    await Promise.resolve().then(async () => {
      const line = await writeFlowChart(evidence, { runDirectory: evidence, stepsDirectory });
      log(`[attempt] ${line}`);
      await appendFile(path.join(evidence, "attempt-report.txt"), `${line}\n`).catch(/* best-effort: the report may not exist on a run that stopped early */ () => undefined);
    }).catch(/* best-effort: a picture never decides the run */ () => undefined);
    // What the network guard blocked is named in the report, whatever ended the run: a frame that never loaded is otherwise a silent gap.
    await Promise.resolve().then(async () => {
      const lines = guardViolationLines(session?.browser.guard.violations() ?? []);
      if (lines.length === 0) return;
      process.stdout.write(`[attempt] ${lines[0]}\n`);
      await appendFile(path.join(evidence, "attempt-report.txt"), `${lines.join("\n")}\n`);
    }).catch(/* best-effort: the report may not exist on a run that stopped early */ () => undefined);
    try {
      await session?.close();
      if (side.replay) await writeFile(path.join(evidence, "recorded-replay.json"), JSON.stringify({ proof: "recorded_model_fixture_runtime", ...side.replay(), domainEvidenceReplayed: false, fullAttemptAccepted: false }, null, 2));
    } finally {
      await side.server?.close();
      await costs?.poll();
      await labRun?.close({ verdict }).catch(/* best-effort: the run's own bundle is already written */ () => undefined);
    }
  }
  return exitCode;
}
