import { evidenceRunDatasets } from "../../run-datasets.js";
import type { LabRunEvidence } from "../../fluxnode-run/index.js";
import type { CreatedFlowChat } from "../chat/index.js";
import { lastingViewOf, readSiteBaseline, readSiteState } from "../site-change/index.js";
import type { CreatedFlowAnswerStage } from "./ports.js";
import type { CreatedFlowDatasetSource } from "../judgement.js";

/**
 * The answer stage of a real run: rows from the attempt's FluxNode run (its evidence's datasets, every row), the site
 * through the fixture's control, and what the panel shows. Reading the chat as words is the one thing that changes when
 * the Answer lane lands its turn: swap `chat` for a port that reads it (`ChatAnswerPort`).
 *
 * The rows are the ones the run's attempt stored (its session's datasets and its result's rows run), as Core read them
 * for the evidence; an attempt that stored none, or a run the Lab has no evidence of, has nothing readable.
 */
export function liveAnswerStage(input: {
  scenarioId: string;
  scenarioOrigin: string;
  runToken: string;
  /** The chat the person reads, when the run has one. */
  chat?: Pick<CreatedFlowChat, "shows"> | undefined;
  secretValues: readonly string[];
}): CreatedFlowAnswerStage {
  const { scenarioOrigin, runToken, scenarioId } = input;
  return Object.freeze({
    readBaseline: () => readSiteBaseline(scenarioOrigin, runToken, scenarioId),
    readSiteView: async () => lastingViewOf(scenarioId)(await readSiteState(scenarioOrigin, runToken, scenarioId)),
    readStoredRows: async (run: LabRunEvidence | undefined): Promise<CreatedFlowDatasetSource | null> => {
      const attempt = run?.attempts.find((candidate) => candidate.attemptId === run.result?.attemptId) ?? run?.attempts.at(-1);
      if (!attempt || attempt.datasets.length === 0) return null;
      return { extracted: evidenceRunDatasets(attempt.datasets), actions: [], extractionDurationsByNode: new Map() };
    },
    chat: {
      readShownAnswer: async () => {
        if (!input.chat) return null;
        const text = await input.chat.shows();
        return text.trim() === "" ? null : { form: "text" as const, text };
      },
    },
    secretValues: input.secretValues,
    standIns: [],
  });
}
