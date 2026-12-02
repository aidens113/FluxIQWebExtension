// One live provider run, from the parsed command line to the attested result.
//
// The runner owns a scenario run; it should not also own the credential's
// provenance or the arithmetic of a budget. All of that lives here, behind the
// moments the runner does understand: begin one before anything starts, put
// the run's key where the person's client reads it, and settle each FluxNode
// run the lane followed from that run's own evidence. A model call needs no
// grant, and a FluxNode run carries no operator permit: a lasting act is asked
// about in the chat and answered there by the Lab's person.

import { type LlmActionConsequence, type LlmExecutionProfile, type LlmUsage } from "@fluxiq-web-extension/test-contracts";
import { RunnerFailure } from "../failure.js";
import type { LabRunEvidence } from "../flow-lane/index.js";
import { installLiveLlmSessionKey, type LiveLlmAuthorizationControl } from "./authorize-flow.js";
import { assertLiveLlmBudgetHeld } from "./budget.js";
import { liveLlmBudgetFindings, type LiveLlmBudgetFinding } from "./budget/index.js";
import { assertProviderCallsAsDeclared, type DeclaredProviderCalls } from "./declared-provider-calls.js";
import { liveLlmBuildCostCeilingUsd } from "./build-cost-ceiling.js";
import { liveLlmCoreDefaultModel } from "./core-default-model.js";
import { liveLlmFluxNodeRunRecord, liveLlmFluxNodeUsage, type LiveLlmFluxNodeRunRecord } from "./fluxnode-usage.js";
import { assertLiveLlmLaunchable, planLiveLlmExecution, type LiveLlmPlan } from "./live-llm-plan.js";
import { assertLlmMaxCostWithinCeiling } from "./max-cost-within-ceiling.js";
import type { LiveLlmObservedUsage } from "./observed-usage.js";
import { resolveLiveLlmProviderCredential, type LiveLlmProviderCredential } from "./provider-credential.js";
import { liveLlmRunSpend, type LiveLlmFlowSpendControl, type LiveLlmRunSpend } from "./flow-spend.js";
import { LiveLlmFlowSpendReader } from "./spend-reader.js";
import { stepLogObservedCalls } from "./call-rows.js";
import type { ProviderFailureRequestBounds } from "../provider-failure/index.js";

/** What the run needs from whichever Core it is driving, kept structural so this module imports no topology. */
export type LiveLlmRunCredentials = { projectId?: string; authorizationPassword?: string; authorizationPin?: string };
/** The bundle, as far as this module needs one. */
export type LiveLlmRunBundle = { writeStructured(bundlePath: string, value: unknown): Promise<unknown> };
type LiveLlmPublish = (details: Record<string, unknown>) => Promise<unknown>;

/**
 * Where a settlement reads the Flow's purse (`get-flow-spend`, `./flow-spend.ts`): the run's
 * control, and the project its Flow lives in. Absent, the purse is reported unknown and the
 * run's own evidence is the whole account.
 */
export type LiveLlmFluxNodeSettlementScope = { control?: LiveLlmFlowSpendControl & object; projectId?: string };

/**
 * Plans and credentials a live run, or refuses. Every refusal fails closed: a
 * profile Core could not execute inside its own stated bounds, a task that ran
 * only on a retired lane, a target this runner does not own, and an absent
 * credential, are refusals before a topology starts -- never a quiet fall back
 * to a deterministic run that would then report a green result no model saw.
 *
 * A live run launches `create-flow` only, which builds its Flow from an
 * instruction task; the tasks that ran on the retired recording-built lane are
 * refused with the path that replaced them (`assertLiveLlmLaunchable`).
 */
export async function beginLiveLlmRun(input: {
  profile: LlmExecutionProfile;
  repositoryRoot: string;
  environment: NodeJS.ProcessEnv;
  targetMode: string;
  /**
   * Where the per-build cost ceiling and Core's default model are read: what
   * `buildFluxIQEnvironment` gives Core, by default this process's arguments
   * and environment. The default model is read from `args`' `--llm-model` only.
   */
  costCeilingSources?: { args: readonly string[]; environment: NodeJS.ProcessEnv };
}): Promise<LiveLlmRun> {
  const sources = input.costCeilingSources ?? { args: process.argv, environment: process.env };
  const buildCostCeilingUsd = liveLlmBuildCostCeilingUsd(input.repositoryRoot, sources.args, sources.environment);
  // A typed --llm-max-cost-usd above that ceiling is refused, never clamped in silence.
  assertLlmMaxCostWithinCeiling(sources.args, buildCostCeilingUsd);
  const plan = planLiveLlmExecution(input.profile, buildCostCeilingUsd, liveLlmCoreDefaultModel(sources.args));
  assertLiveLlmLaunchable(plan);
  if (input.targetMode !== "isolated" && input.targetMode !== "persistent-isolated") {
    throw new RunnerFailure("fixture.invalid", `A live LLM run needs a Core this runner owns, and the ${input.targetMode} target's is not; use --target isolated or persistent-isolated`);
  }
  const credential = await resolveLiveLlmProviderCredential({ repositoryRoot: input.repositoryRoot, environment: input.environment, provider: plan.provider });
  return new LiveLlmRun(plan, credential);
}

/** One settled FluxNode run: its record for the snapshot, and its usage as the budget reads it. */
type SettledFluxNodeRun = { record: LiveLlmFluxNodeRunRecord; observed: LiveLlmObservedUsage };

export class LiveLlmRun {
  /** Every FluxNode run settled so far, in the order the lane followed them. */
  private readonly settled: SettledFluxNodeRun[] = [];
  /** What settlements noticed that is not a failure (`reservation-findings.ts`), by run. */
  private findings: Array<LiveLlmBudgetFinding & { runId: string }> = [];
  /** The run's step log (`steps/`), where Core writes every provider call; `undefined` for a run that keeps none. */
  private stepLogDirectory: string | undefined;
  /** The run's Flow, and its spend as Core's purse records it (`./spend-reader.ts`). */
  private readonly flowSpend = new LiveLlmFlowSpendReader();
  /** What that purse held when it was last read; unknown (`not_settled`) before then. */
  private runSpend: LiveLlmRunSpend;
  /** What the run's scenario declares about provider calls; `null` until the runner reads the resolved workflow, and for a scenario that declares nothing. */
  private declaredCalls: DeclaredProviderCalls | null = null;

  constructor(private readonly plan: LiveLlmPlan, private readonly credential: LiveLlmProviderCredential) {
    this.runSpend = liveLlmRunSpend(null, plan.maxTotalEstimatedCostUsd, "not_settled");
  }
  /** The authoring mode the run's Core was started in: answer-first, the only one (`../environment.ts`). */
  get coreAuthoringMode(): LiveLlmPlan["coreAuthoringMode"] { return this.plan.coreAuthoringMode; }

  /**
   * Where Core logs this run's model and tool steps (`FLUXIQ_LLM_STEP_LOG_DIR`).
   * Every settlement lists the calls it holds, one row each (`call-rows.ts`);
   * the run's totals are Core's, never the log's.
   */
  readStepLogFrom(stepsDirectory: string): void {
    this.stepLogDirectory = stepsDirectory;
  }

  /** Whether this run builds its Flow from an instruction task rather than from a recording. */
  get createsFlow(): boolean {
    return this.plan.task === "create-flow";
  }

  /**
   * Refuses, before anything starts, what a FluxNode run started from the
   * extension's chat cannot honor. The chat sends no operator permit -- a
   * lasting act is asked about in the thread and answered there, by the Lab's
   * person at the task's point -- and Core runs a new FluxNode on the default
   * model the run's Core was started with (`plan.coreDefaultModel`,
   * `FLUXIQ_LLM_DEFAULT_MODEL` from `--llm-model`, `./default-model-env.ts`)
   * and under its per-build ceiling (`FLUXIQ_LLM_RUN_COST_CEILING_USD`). A run
   * that permitted a consequence, chose another model or named a lower ceiling
   * would be measuring something the chat never asked for.
   */
  assertChatBuildable(): void {
    if (!this.createsFlow) return;
    const direct = "or pass --direct-api-build for a test-only run, started by the Lab through the SDK, that is never counted as a pass";
    if (this.plan.permittedConsequences.length > 0) {
      throw new RunnerFailure("fixture.invalid", `--llm-permit ${this.plan.permittedConsequences.join(",")} cannot reach a FluxNode run started from the extension's chat: the chat sends no permit, and the Lab's person answers FluxIQ's question at the task's permission point instead. Leave it out, ${direct}`);
    }
    if (this.plan.model !== this.plan.coreDefaultModel) {
      throw new RunnerFailure("fixture.invalid", `A FluxNode run started from the extension's chat runs on the default model the run's Core was started with (${this.plan.coreDefaultModel}), not ${this.plan.model}. Pass --llm-model ${this.plan.model} so the Lab starts Core on it, ${direct}`);
    }
    const ceiling = this.plan.buildCostCeilingUsd;
    if (this.plan.maxTotalEstimatedCostUsd !== ceiling) {
      throw new RunnerFailure("fixture.invalid", `A FluxNode run started from the extension's chat is held to FluxIQ's per-build ceiling of $${ceiling}, and --llm-max-cost-usd ${this.plan.maxTotalEstimatedCostUsd} cannot reach the run the chat starts. Pass --llm-max-cost-usd ${ceiling} or --llm-cost-ceiling-usd ${this.plan.maxTotalEstimatedCostUsd}, ${direct}`);
    }
  }

  /**
   * Puts the run's key in the person's Secret Keys, so every FluxNode run the
   * person's client starts -- from the chat or through the SDK, on the person's
   * own session -- can reach the provider. A connected client has model access
   * (2026-11-14), so this is the only setup a run needs; a run whose key is
   * missing ends `waiting_for_person` with `waitingReason: "setup"`, which the
   * lane reports as a setup failure.
   */
  chatBuildAuthorizer(control: LiveLlmAuthorizationControl, core: LiveLlmRunCredentials): () => Promise<void> {
    return async () => {
      if (this.plan.purpose !== "build_and_adapt") throw new RunnerFailure("fixture.invalid", `A ${this.plan.purpose} run cannot build a Flow`);
      if (!core.authorizationPassword) throw new RunnerFailure("environment.missing", "A live LLM run needs the account password its Core was bootstrapped with, and this topology published none");
      await installLiveLlmSessionKey(control, { plan: this.plan, credentialValue: this.credential.value, authorizationPassword: core.authorizationPassword, ...(core.authorizationPin ? { authorizationPin: core.authorizationPin } : {}) });
    };
  }

  /** The purse a FluxNode the Lab defines itself (a direct run) is given: the run's whole-build allowance (`--llm-max-cost-usd`, held to Core's ceiling). */
  get fluxNodeBudgetUsd(): number {
    return this.plan.maxTotalEstimatedCostUsd;
  }

  /** The task this run builds for, for the run's record. */
  describeTask(): { task: string; purpose: string } {
    return { task: this.plan.task, purpose: this.plan.purpose };
  }

  /**
   * The credential, for the run's redaction attestation to scan for. It is
   * deliberately not added to the bundle's redactor: a redactor would scrub it
   * on write and hide the very leak the scan exists to find.
   */
  get redactionLiterals(): readonly string[] {
    return [this.credential.value];
  }

  /**
   * The bounds the run authorized a single provider call to have, for the
   * local provider-failure diagnostic to record beside a failure.
   */
  get providerRequestBounds(): ProviderFailureRequestBounds {
    return {
      provider: this.plan.provider,
      model: this.plan.model,
      maxInputTokens: this.plan.tokenLimits.maxInputTokens,
      maxOutputTokens: this.plan.tokenLimits.maxOutputTokens,
      maxTotalTokensPerRequest: this.plan.tokenLimits.maxTotalTokens,
      ...(this.plan.maxTotalTokensPerRun === undefined ? {} : { maxTotalTokensPerRun: this.plan.maxTotalTokensPerRun }),
      timeoutMs: this.plan.timeoutMs,
    };
  }

  /**
   * What the evaluation records: every provider call this run paid for, as
   * Core's purse counted them (`flow-spend.ts`), or, where the purse kept no
   * itemised record, the calls every settled FluxNode run's evidence counted.
   * `calls` stays 0 until a run has settled.
   */
  get usage(): LlmUsage {
    return { mode: "live", profileId: this.plan.profileId, calls: this.runSpend.calls ?? this.settled.reduce((sum, run) => sum + run.observed.calls, 0) };
  }

  /**
   * Refuses a scenario run that does not fit this task: a live run is a
   * `create-flow` run (`assertLiveLlmLaunchable`), which needs an instruction
   * task to build from.
   */
  assertLane(lane: { creation: boolean }): void {
    assertLiveLlmLaunchable(this.plan);
    if (!lane.creation) throw new RunnerFailure("fixture.invalid", "--llm-task create-flow needs an instruction task to build from, and this run carries none");
  }

  /**
   * What the run's scenario or variant declares about provider calls, read
   * once the workflow is resolved and before anything starts. A declaration
   * holds a later attempt on the saved Flow to spending nothing in place of the
   * default check; it never reaches the first attempt, which explores and must
   * reach a provider whatever was declared.
   */
  expectProviderCalls(declared: DeclaredProviderCalls | null): void {
    this.declaredCalls = declared;
  }

  /**
   * What this run is authorized to do, for a dry run to print: the plan's
   * bounds and where the credential was found, never the credential.
   */
  describe() {
    const plan = this.plan;
    return {
      profileId: plan.profileId,
      provider: plan.provider,
      model: plan.model,
      coreDefaultModel: plan.coreDefaultModel,
      coreAuthoringMode: plan.coreAuthoringMode,
      task: plan.task,
      purpose: plan.purpose,
      authorized: {
        tokenLimits: plan.tokenLimits,
        ...(plan.maxTotalTokensPerRun === undefined ? {} : { maxTotalTokensPerRun: plan.maxTotalTokensPerRun }),
        timeoutMs: plan.timeoutMs,
        maxEstimatedCostUsd: plan.maxEstimatedCostUsd,
        maxTotalEstimatedCostUsd: plan.maxTotalEstimatedCostUsd,
      },
      permittedConsequences: [...plan.permittedConsequences],
      credentialSource: { name: this.credential.name, from: this.credential.source },
    };
  }

  /**
   * Settles one FluxNode run the lane followed, from its own evidence: what it spent
   * (Core's `cost` and each attempt's `spend`), the Flow's purse as Core recorded it
   * (`get-flow-spend`, read by the Flow the evidence names), and the step log's rows.
   * The record is written and published before any check, so a run that overspent or
   * reached no provider still leaves the evidence that says so. Then:
   *
   * - every run is held to the plan's caps on its own, as Core holds each attempt to its purse;
   * - every call the step log names must have run on the authorized provider and model;
   * - the first run explores, so it must have reached a provider, unless it is waiting for
   *   setup (a missing model key), which the lane reports as its own ending;
   * - a later run on the saved Flow is held to the scenario's declaration when it makes one.
   *
   * This one settlement replaces the build and repair hooks: a repair is a later attempt
   * whose route says so, and its spend is that run's.
   */
  async settleFluxNodeRun(evidence: LabRunEvidence, phase: LiveLlmFluxNodeRunRecord["phase"], scope: LiveLlmFluxNodeSettlementScope, bundle: LiveLlmRunBundle, publish: LiveLlmPublish): Promise<void> {
    const record = liveLlmFluxNodeRunRecord(evidence, phase);
    const projectId = evidence.projectId ?? evidence.result?.projectId ?? scope.projectId;
    if (scope.control && projectId && record.flowId) this.flowSpend.name(scope.control, projectId, record.flowId);
    this.runSpend = await this.flowSpend.read(this.plan.maxTotalEstimatedCostUsd);
    // Held to the caps on Core's own count for this run. The step log's rows are the whole Lab run's -- every FluxNode
    // run writes into the one `steps/` -- so they itemise the snapshot and are checked for provider and model, never
    // added into one run's totals.
    const observed = liveLlmFluxNodeUsage(evidence);
    const rows = await stepLogObservedCalls(this.stepLogDirectory, observed, observed.calls);
    this.settled.push({ record, observed });
    const found = liveLlmBudgetFindings(this.plan, observed).map((finding) => ({ ...finding, runId: record.runId }));
    this.findings = [...this.findings.filter((finding) => finding.runId !== record.runId), ...found];
    await this.writeSnapshot(bundle, rows ? { ...observed, ...rows } : observed);
    await publish({ fluxNodeRun: { runId: record.runId, phase, status: record.status, path: record.path }, calls: observed.calls, totalEstimatedCostUsd: observed.totalEstimatedCostUsd, runTotal: spendSummary(this.runSpend), ...(observed.gate ? { llmGate: observed.gate } : {}), ...(found.length ? { findings: found } : {}) });
    assertLiveLlmBudgetHeld(this.plan, observed);
    const strays = (rows?.observedCalls ?? []).filter((call) => (call.provider !== null && call.provider !== this.plan.provider) || (call.model !== null && call.model !== this.plan.model));
    if (strays.length > 0) {
      const stray = strays[0]!;
      throw new RunnerFailure("runtime.behavior", `A FluxNode run's model call ran on ${stray.provider ?? "an unreported provider"}/${stray.model ?? "an unreported model"}, not the authorized ${this.plan.provider}/${this.plan.model}`, { details: { runId: record.runId, strayCalls: strays.length } });
    }
    const waitingForSetup = evidence.result?.status === "waiting_for_person" && evidence.result.waitingReason === "setup";
    if (phase === "first" && !waitingForSetup) assertProviderCallsAsDeclared(this.plan, observed, null);
    if (phase === "later" && this.declaredCalls !== null) assertProviderCallsAsDeclared(this.plan, observed, this.declaredCalls);
  }

  /**
   * `snapshots/live-llm.json`: what was authorized, what the run permitted, and
   * what it spent. `observed` is the latest settled run's own usage, with the
   * whole run's calls and dollars in place of its own, as Core's purse recorded
   * the Flow's spend (`flow-spend.ts`), because they are the figures every reader
   * of this file takes as what the run cost -- the machine's spend ledger among
   * them -- and `null` where Core holds no figure (`runSpend.source` says why).
   * `fluxNodeRuns` lists every FluxNode run the lane settled, each with Core's
   * own count, so no run's spend is folded into another's.
   */
  private async writeSnapshot(bundle: LiveLlmRunBundle, observed: LiveLlmObservedUsage): Promise<void> {
    const spend = this.runSpend;
    await bundle.writeStructured("snapshots/live-llm.json", {
      schemaVersion: "0.1",
      profileId: this.plan.profileId,
      provider: this.plan.provider,
      model: this.plan.model,
      task: this.plan.task,
      purpose: this.plan.purpose,
      coreAuthoringMode: this.plan.coreAuthoringMode,
      credentialSource: { name: this.credential.name, from: this.credential.source },
      authorized: {
        tokenLimits: this.plan.tokenLimits,
        ...(this.plan.maxTotalTokensPerRun === undefined ? {} : { maxTotalTokensPerRun: this.plan.maxTotalTokensPerRun }),
        timeoutMs: this.plan.timeoutMs,
        maxEstimatedCostUsd: this.plan.maxEstimatedCostUsd,
        maxTotalEstimatedCostUsd: this.plan.maxTotalEstimatedCostUsd,
      },
      // The consequences the operator permitted (`--llm-permit`); a FluxNode run carries none, so this is empty for a chat run.
      permittedConsequences: [...this.plan.permittedConsequences] as LlmActionConsequence[],
      declared: this.plan.declared,
      // What the scenario or variant declared a later attempt may spend, when it declared anything; `null` otherwise.
      expectedProviderCalls: this.declaredCalls,
      observed: { ...observed, calls: spend.calls ?? this.settled.reduce((sum, run) => sum + run.observed.calls, 0), totalEstimatedCostUsd: spend.totalEstimatedCostUsd ?? this.settled.reduce((sum, run) => sum + run.observed.totalEstimatedCostUsd, 0), phases: spend.phases, perBuild: spend.perBuild },
      runSpend: spend,
      fluxNodeRuns: this.settled.map((run) => run.record),
      findings: this.findings,
    });
  }
}

/**
 * The whole run's calls and cost, for the settle event, and a Flow that spent
 * past the ceiling; `spendSource` says why the figures are `null` or partial
 * when Core's purse held no itemised record of the Flow.
 */
function spendSummary(spend: LiveLlmRunSpend): Record<string, unknown> {
  return { calls: spend.calls, totalEstimatedCostUsd: spend.totalEstimatedCostUsd, ...(spend.perBuild.overCeiling > 0 ? { buildsOverCeiling: spend.perBuild.overCeiling, perBuildCeilingUsd: spend.perBuild.ceilingUsd } : {}), ...(spend.source === "flow_purse" ? {} : { spendSource: spend.source }) };
}
