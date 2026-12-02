// A build Core has ended (t1125), as its build-ended hook names it (Core
// `domain-build-state/build-ended.ts`): one build of one Flow, every brief of
// it. Every in-process memory keyed by a build slot (`./build-key.ts`) lets go
// of the slots it names.

import { webNodeBuildSlot } from "./build-key";

/** The build Core ended: what its build-ended hook hands this domain. */
export type WebNodeEndedBuild = { readonly projectId: string; readonly flowId: string; readonly buildId: string };

/** Whether `slot`, a `webNodeBuildSlot` or a key that starts with one, belongs to `build`, under any brief. */
export function webNodeSlotOfEndedBuild(slot: string, build: WebNodeEndedBuild): boolean {
  return slot.startsWith(webNodeBuildSlot({ projectId: build.projectId, flowId: build.flowId, buildId: build.buildId, callScope: undefined }));
}
