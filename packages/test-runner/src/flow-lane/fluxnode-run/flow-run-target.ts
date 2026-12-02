/**
 * A saved Flow the Lab runs: the project it lives in and its id. Core runs it as itself (`flow: { flowId, start? }` with
 * `context.home`, the SDK's `startFlowRun`), whether a FluxNode, the panel's editor or an import made it; `start` names
 * the step to start from, when not the first.
 */
export type LabFlowRunTarget = { projectId: string; flowId: string; start?: string };
