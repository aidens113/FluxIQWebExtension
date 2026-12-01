import { actionReadCapture } from "../extract/tests/read-capture";
import type { ListExtractionOptions, ListExtractionOutcome } from "../../extraction";
import type { ContentActionDependencies } from "../types";

/**
 * The two dependencies a list read needs now that a read must be captured
 * completely: the capture port, and a list capability whose outcome carries the
 * complete source rows, a live source watch and a complete original receipt.
 * `read` decides what the read itself answers; the capture stays a unit port.
 */
export function capturedRead(read: (request: unknown, options?: ListExtractionOptions) => Promise<ListExtractionOutcome> | ListExtractionOutcome): Pick<ContentActionDependencies, "readCapture" | "extractList"> {
  const capture = actionReadCapture();
  return {
    readCapture: capture.port,
    extractList: async (request, options) => {
      const outcome = await read(request, options);
      return { ...outcome, sourceRecords: outcome.sourceRecords ?? outcome.records, sourceWatch: capture.port.watch([]), datasetCaptures: [capture.original] };
    }
  };
}
