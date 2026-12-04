import type { ChatDownload, ChatResultsPort, FluxNodeRunPort } from "@fluxiq/ui-components";
import type { PanelStore } from "../../../../state";
import { readOneAttempt, readThreadAttempts } from "./read-core-outcomes";
import { readExport } from "./read-export";
import { carryOnAttempt, runAttemptAgain } from "./run-again";
import { waitingAsRunSays } from "./waiting-as-run-says";

/**
 * The chat's answer turn for the attempts Core keeps. Core keeps a task's attempts, and each read asks it for them
 * (`taskOutcomes`), through the contract: a record that fails fails the read. The runs this chat follows through
 * the FluxNode wrapper (`ChatTransport.fluxNodes`) are told by the wrapper from their own ending, so nothing is
 * rebuilt here from a finished run's dataset.
 *
 * **Spend.** An attempt's spend is real, so the port says nothing against it: leaving out `reportsSpend` is what lets
 * the answer turn and the meter tell it. Nothing here throws: a failed read is a failed result.
 *
 * **A closed panel loses nothing.** A task's result is Core's, kept per task, and `readThread` asks Core on every
 * read, so a result that arrived while no panel was open is told by the first read of a panel opened afterwards.
 *
 * **Run again** and **Carry on** on an attempt's answer are FluxNode runs (`./run-again.ts`): the task's FluxNode
 * by its name, and the attempt's run from its resume handle with the budget to add. Where that run needs its secret
 * inputs given again, or a client to connect, the outcome says so (`./waiting-as-run-says.ts`).
 */
export function resultsPort(request: PanelStore["request"], download: ChatDownload, fluxNodes: FluxNodeRunPort): ChatResultsPort {
  return {
    readThread: async (query) => {
      const attempts = await readThreadAttempts(request, query);
      return attempts.ok ? { ok: true, value: { outcomes: await waitingAsRunSays(request, attempts.value) } } : attempts;
    },
    readAttempt: async (query) => {
      const attempt = await readOneAttempt(request, query);
      return attempt.ok ? { ok: true, value: (await waitingAsRunSays(request, [attempt.value]))[0] ?? attempt.value } : attempt;
    },
    exportRows: async ({ runId, datasetId, format }) => {
      const exported = await readExport(request, { runId, datasetId, format });
      if (!exported.ok) {
        return exported;
      }
      if (exported.value.tooLarge) {
        return { ok: false, sentence: "That file is too large to save here. Export it in FluxIQ." };
      }
      try {
        download(exported.value.fileName, exported.value.contentType, exported.value.body);
      } catch {
        return { ok: false, sentence: "I couldn't save the file here. Try again, or export it in FluxIQ." };
      }
      return { ok: true, value: { fileName: exported.value.fileName } };
    },
    addBudgetAndCarryOn: (query) => carryOnAttempt(request, fluxNodes, query),
    runAgain: (query) => runAttemptAgain(request, fluxNodes, query)
  };
}
