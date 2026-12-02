import { defineFluxNode, type z } from "@fluxiq/sdk";

/** What a Lab build or replay asks for. The goal and start are the task's own words and page; nothing else of the task reaches Core. */
export type LabFluxNodeRequest = {
  /** The FluxNode's name; the same name is the same Flow, so a later attempt replays what an earlier one saved. */
  name: string;
  goal: string;
  start: string;
  /** The site's host, which is the whole scope of the run. */
  host: string;
  budgetUsd: number;
  /** Checks the run's outputs in this process; a string is the reason it says no. */
  check?: (outputs: unknown) => true | string;
  /** The columns the result must carry, when the task names them. */
  outputs?: z.ZodTypeAny;
};

/** A web-automation FluxNode for one Lab task. Recordings and the offline engine stay at their defaults (on): no option here turns either off. */
export function labFluxNode(request: LabFluxNodeRequest) {
  const check = request.check;
  return defineFluxNode({
    name: request.name, runtime: "web-automation", goal: request.goal, start: request.start,
    scope: { sites: [request.host], acts: [] },
    ...(request.outputs ? { outputs: request.outputs } : {}),
    ...(check ? { check: ({ outputs }: { outputs: unknown }) => check(outputs) } : {}),
    options: { budgetUsd: request.budgetUsd },
  });
}
