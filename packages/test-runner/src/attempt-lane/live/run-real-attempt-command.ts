import { appendFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { LabCommand } from "../../commands.js";
import { captureBrowserWindows } from "../../extension-chat-check/index.js";
import { writeFlowChart } from "../../flow-chart/index.js";
import { resolveLabPaths } from "../../lab-instance/index.js";
import { countSteps, LabRunRecord } from "../../lab-runs/index.js";
import { parseRealSiteTask, type RealSiteTask } from "../../real-site-task/index.js";
import { offlineSourceFingerprint } from "../scoreboard/index.js";
import { attemptsInOrder } from "../attempts-in-order.js";
import { proveContinuation, type ContinuationSide } from "../continuation.js";
import { attemptCacheShare, guardViolationLines, openLiveAttemptSession, readTaskAttempt, type LiveAttemptSession } from "./attempt/index.js";
import { attemptSpeed } from "./attempt/index.js";
import { attemptBalanceFailures } from "./balance-failures.js";
import { attemptRunId, liveSide, pictureOfAnswer } from "./attempt-run-parts.js";
import { AttemptCostReporter } from "./cost-progress/index.js";
import { followAttempt } from "./follow-attempt.js";
import { attemptModelRecord } from "./model-record.js";
import { savedOf, startedFromOf } from "./live-driver.js";
import { writePaidAttemptBundle } from "./paid-attempt-bundle.js";
import { renderRealSiteReview, type RealSiteReviewAttempt } from "./real-site-review.js";
import { taskSpendOverBudget } from "./task-spend-over-budget.js";

export type RealAttemptCommandInput = {
  command: Extract<LabCommand, { command: "real-attempt" }>;
  repositoryRoot: string;
  fluxiqRepositoryRoot: string;
  environment: NodeJS.ProcessEnv;
  argv: readonly string[];
  log?: (line: string) => void;
};

/** What the ledger and the run index call every real-site run's scenario. */
const REAL_SITE_SCENARIO = "real-site";
/** The verdict of a run that ended and waits for a person: the Lab never passes a real site. */
const NEEDS_REVIEW = "needs_review";
const STEP_FILES = /^(request\.json|.*(page|view).*)$/iu;

type Kept = ContinuationSide & { review: RealSiteReviewAttempt };

/** The folders a step log gained since `from` steps, each with the request and page files worth opening, relative to the run folder. */
async function stepsSince(stepsDirectory: string, evidence: string, from: number): Promise<RealSiteReviewAttempt["steps"]> {
  const names = (await readdir(stepsDirectory, { withFileTypes: true })).filter((entry) => entry.isDirectory() && /^\d{4,}-/u.test(entry.name)).map((entry) => entry.name).sort();
  const relative = path.relative(evidence, stepsDirectory).split(path.sep).join("/");
  return Promise.all(names.slice(from).map(async (step) => ({ step, files: (await readdir(path.join(stepsDirectory, step))).filter((file) => STEP_FILES.test(file)).sort().map((file) => `${relative}/${step}/${file}`) })));
}

/**
 * `lab real-attempt --task-file FILE`: `lab attempt`'s run on a real site. The same chat, live provider, run watcher,
 * spend ledger, step files and continuation proof; no fixture seed, reset, variant or oracle, and no score. The attempts
 * are one workspace and one thread, the same words typed again on the site as it stands, and the run ends `needs_review`:
 * `review.md` is what a person judges it by. The browser may reach the public web for this command only
 * (`realSiteNetworkPolicy`); the task only reads (`readOnly`), which the instruction and the review say and the Lab cannot enforce on a site.
 */
export async function runRealAttemptCommand(input: RealAttemptCommandInput): Promise<number> {
  const { command, repositoryRoot, fluxiqRepositoryRoot } = input;
  const log = input.log ?? ((line: string) => { process.stderr.write(`${line}\n`); });
  const task: RealSiteTask = parseRealSiteTask(await readFile(path.resolve(command.taskFile), "utf8"));
  const planned = await liveSide(input, command.llm);
  if (command.dryRun) {
    process.stdout.write(`${JSON.stringify({ status: "ready", providerCallCount: 0, lane: "real-attempt", entry: "chat", task: task.taskId, startUrl: task.startUrl, readOnly: true, attempts: command.attempts, network: "public web for the browser; the run's own Core, gateway and panel only on this machine", live: planned.live?.describe() ?? null })}\n`);
    return 0;
  }
  const paths = resolveLabPaths(repositoryRoot, input.environment);
  const startedAt = new Date().toISOString();
  const runId = attemptRunId(Date.now());
  const evidence = path.join(paths.runsDirectory, "attempts", runId);
  await mkdir(evidence, { recursive: true });
  const [coreSource, extensionSource] = await Promise.all([offlineSourceFingerprint(fluxiqRepositoryRoot), offlineSourceFingerprint(repositoryRoot)]);
  await writeFile(path.join(evidence, "source.json"), JSON.stringify({ core: coreSource, extension: extensionSource }, null, 2));
  await writeFile(path.join(evidence, "task.json"), JSON.stringify(task, null, 2));
  const live = planned.live!;
  const modelRecord = attemptModelRecord(live);
  const labRun = await LabRunRecord.open({ environment: input.environment, runId, startedAt, scenarioId: REAL_SITE_SCENARIO, work: task.taskId, bundlePath: path.resolve(paths.runsDirectory, runId), repositoryRoot });
  if (labRun.stepsDirectory) live.readStepLogFrom(labRun.stepsDirectory);
  const stepsDirectory = labRun.stepsDirectory ?? path.join(evidence, "steps");
  const costs = new AttemptCostReporter(stepsDirectory, log);
  let session: LiveAttemptSession | undefined;
  const kept = new Map<number, Kept>();
  const notes: string[] = [];
  let stepsSoFar = 0;
  let verdict = "failed";
  let exitCode = 1;
  const writeReview = async (): Promise<void> => {
    const ordered = [...kept.keys()].sort((a, b) => a - b).map((ordinal) => kept.get(ordinal)!);
    const continuations = ordered.slice(1).map((later, index) => proveContinuation(ordered[index]!, later));
    await writeFile(path.join(evidence, "review.md"), renderRealSiteReview({ task, verdict, runId, attempts: ordered.map((entry) => entry.review), continuations, notes }));
    await writeFile(path.join(evidence, "attempt.json"), JSON.stringify({ ...modelRecord, taskId: task.taskId, verdict, continuations, attempts: ordered.map((entry) => ({ ...entry.review, shown: undefined })) }, null, 2));
  };
  try {
    session = await openLiveAttemptSession({
      repositoryRoot, fluxiqRepositoryRoot, runsDirectory: paths.runsDirectory, runId, seed: 1, realSiteUrl: task.startUrl,
      environment: input.environment, args: input.argv, stepLogDirectory: stepsDirectory, startupLogsDirectory: path.join(evidence, "startup-logs"),
      authorize: planned.authorize, log,
    });
    const opened = session;
    const known = new Set<string>();
    const taskBudgetUsd = live.describe().authorized.maxTotalEstimatedCostUsd;
    let spentSoFarUsd = 0;
    let finishedAttempts = 0;
    const { outcomes, stoppedShort } = await attemptsInOrder<Kept>({
      attempts: command.attempts,
      run: async (ordinal) => {
        log(`[real-attempt] attempt ${ordinal}: typing the instruction into the chat`);
        const { conversationId } = await opened.send(task.instruction);
        const followed = await followAttempt({
          control: opened.control, projectId: opened.projectId, conversationId, known,
          progress: async () => {
            await costs.poll();
            return { marker: `${await countSteps(stepsDirectory)} steps` };
          },
          describeChat: () => opened.browser.panel?.text() ?? Promise.resolve(""),
          onChange: (line) => log(`[real-attempt] ${line}`),
        });
        const outcome = await readTaskAttempt(opened.control, opened.projectId, followed.attempt.attemptId);
        const { attempt } = outcome;
        known.add(attempt.attemptId);
        log(`[real-attempt] it ended: ${attempt.status}${attempt.waitingFor ? ` for ${attempt.waitingFor}` : ""}`);
        await costs.finish(attempt.ordinal);
        const folderName = `attempt-${ordinal}`;
        const folder = path.join(evidence, folderName);
        await mkdir(folder, { recursive: true });
        const speed = await attemptSpeed(stepsDirectory, stepsSoFar);
        const cache = await attemptCacheShare(stepsDirectory, stepsSoFar);
        const steps = await stepsSince(stepsDirectory, evidence, stepsSoFar);
        stepsSoFar = await countSteps(stepsDirectory);
        const shown = await pictureOfAnswer(opened, { outcome }, folder, log);
        await writeFile(path.join(folder, "cache-share.json"), JSON.stringify(cache, null, 2));
        const chart = await writeFlowChart(folder, { runDirectory: evidence, stepsDirectory, evidenceDirectory: folder, attempt: ordinal, saved: outcome.saved?.flowId !== undefined }).catch((failed: unknown) => `Flow chart: not written (${failed instanceof Error ? failed.message : String(failed)})`);
        log(`[real-attempt] attempt ${ordinal} ${chart}`);
        const entry: Kept = {
          record: { taskId: task.taskId, attemptId: attempt.attemptId, ordinal: attempt.ordinal, projectId: attempt.projectId, ...(attempt.flowId ? { flowId: attempt.flowId } : {}), path: attempt.path, status: attempt.status === "finished_unchecked" ? "achieved" : attempt.status, spend: attempt.spend, liveSteps: attempt.liveSteps, loopsCaught: attempt.loopsCaught },
          saved: savedOf(outcome), startedFrom: startedFromOf(attempt),
          review: { ordinal, status: attempt.status, ...(attempt.waitingFor ? { waitingFor: attempt.waitingFor } : {}), path: attempt.path, flowId: attempt.flowId ?? null, modelCalls: attempt.spend.calls, interpretationCalls: speed.interpretationCalls, judgeCalls: speed.judgeCalls, usd: attempt.spend.usd, ms: attempt.spend.ms, shown, folder: folderName, steps },
        };
        kept.set(ordinal, entry);
        return entry;
      },
      mayGoOn: async (entry) => {
        if (Number.isFinite(entry.record.spend.usd) && entry.record.spend.usd > 0) spentSoFarUsd += entry.record.spend.usd;
        finishedAttempts += 1;
        if ((await attemptBalanceFailures(stepsDirectory)).length > 0) return "the model service's balance ran out, and no paid work goes on past that";
        if (entry.record.status === "waiting_for_person") return "the attempt is waiting for a person, with none coming";
        if (entry.record.status === "stopped_by_person") return "a person stopped the attempt";
        if (Math.round((taskBudgetUsd - spentSoFarUsd) * 1e6) <= 0 && !entry.saved?.flowId) {
          return `the task's $${taskBudgetUsd.toFixed(2)} budget is spent ($${spentSoFarUsd.toFixed(4)} across ${finishedAttempts} attempt${finishedAttempts === 1 ? "" : "s"}) and no saved Flow was left to replay without a model`;
        }
        return undefined;
      },
    });
    if (stoppedShort !== undefined) notes.push(`Attempt ${outcomes.length + 1} did not run: ${stoppedShort}.`);
    const proofs = outcomes.slice(1).map((later, index) => proveContinuation(outcomes[index]!, later));
    for (const proof of proofs.filter((entry) => !entry.held)) notes.push(`Attempt ${proof.toAttempt} did not start from attempt ${proof.fromAttempt}'s saved work: ${proof.refused.join(", ")}.`);
    const overBudget = taskSpendOverBudget(taskBudgetUsd, outcomes.map((entry) => entry.record.spend.usd));
    if (overBudget !== undefined) notes.push(`Over budget: ${overBudget}.`);
    const ended = outcomes.length === command.attempts && outcomes.every((entry) => entry.record.status === "achieved");
    verdict = ended && proofs.every((entry) => entry.held) && overBudget === undefined ? NEEDS_REVIEW : "failed";
    exitCode = verdict === NEEDS_REVIEW ? 0 : 1;
    await writeReview();
    await writePaidAttemptBundle({ runsDirectory: paths.runsDirectory, runId, startedAt, verdict, plan: live.describe().authorized, spentUsd: outcomes.reduce((sum, entry) => sum + entry.record.spend.usd, 0), stepsDirectory });
    process.stdout.write(`${JSON.stringify({ status: verdict, task: task.taskId, attempts: outcomes.map((entry) => ({ attempt: entry.record.ordinal, ended: entry.record.status, path: entry.record.path, flowId: entry.record.flowId ?? null, calls: entry.record.spend.calls, usd: entry.record.spend.usd, ms: entry.record.spend.ms })), continuations: proofs, review: path.join(evidence, "review.md"), evidence })}\n`);
  } catch (error) {
    verdict = "failed";
    notes.push(`The run stopped: ${error instanceof Error ? error.message : String(error)}`);
    await writeReview().catch(/* best-effort: the error that stopped the run is the one reported */ () => undefined);
    await writePaidAttemptBundle({ runsDirectory: paths.runsDirectory, runId, startedAt, verdict, plan: live.describe().authorized, spentUsd: [...kept.values()].reduce((sum, entry) => sum + entry.record.spend.usd, 0), stepsDirectory }).catch(/* best-effort: the ledger reconciles from the step log */ () => undefined);
    process.stdout.write(`[real-attempt] ${task.taskId}: the run failed; evidence ${evidence}\n`);
    if (session) await captureBrowserWindows(session.browser.browser, session.browser.profileDir).then((taken) => (taken.bytes ? writeFile(path.join(evidence, "stopped.jpg"), taken.bytes) : undefined)).catch(/* best-effort: a picture never decides the run */ () => undefined);
    throw error;
  } finally {
    await Promise.resolve().then(async () => {
      const lines = guardViolationLines(session?.browser.guard.violations() ?? []);
      if (lines.length === 0) return;
      process.stdout.write(`[real-attempt] ${lines[0]}\n`);
      await appendFile(path.join(evidence, "review.md"), `\n## Network guard\n\n${lines.map((line) => `- ${line}`).join("\n")}\n`);
    }).catch(/* best-effort: the review may not exist on a run that stopped early */ () => undefined);
    try {
      await session?.close();
    } finally {
      await costs.poll();
      await labRun.close({ verdict }).catch(/* best-effort: the run's own bundle is already written */ () => undefined);
    }
  }
  return exitCode;
}
