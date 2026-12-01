import type { FluxIQ } from "@fluxiq/sdk";

/**
 * What a FluxNode run did, as Core keeps it (`GET runs/{runId}/evidence`, `FluxIQ.getRunEvidence`): its events and result,
 * and for its attempt the trail, the steps it wrote, the runtime session (run detail, action records, runtime events) and
 * every dataset with all of its rows. Read from the SDK's own type, so it cannot drift from what Core answers.
 */
export type LabRunEvidence = Awaited<ReturnType<FluxIQ["getRunEvidence"]>>;
