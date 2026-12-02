// Core's own domain build state, as this domain reaches it on a host with no
// storage root: the real store and accessor, in memory, with its real bounds.
// One store stands for one host's storage, so a second runtime made over it is
// that host restarted.

import { automationStudioDomainBuildState, AutomationStudioDomainBuildStateStore, type AutomationStudioDomainBuildState } from "fluxiq/automation";
import { WEB_AUTOMATION_DOMAIN_ID } from "../../../../../constants";

/** What a FluxIQ instance with the web domain registered carries for the store, and nothing else. */
export type CoreBuildStateOwner = {
  domains: { maybeGet(domainId: string): unknown };
  programs: { automationStudio: { domainBuildState: AutomationStudioDomainBuildStateStore } };
};

/** The project paths Core's store is built over, which Core does not export by name. */
type ProjectPaths = ReturnType<ConstructorParameters<typeof AutomationStudioDomainBuildStateStore>[0]>;

/** Paths with no storage root: Core's store then keeps its documents in memory and reads nothing else of them (`AS/runtime/domain-build-state/store.ts`). */
function memoryPaths(): ProjectPaths {
  const paths: Pick<ProjectPaths, "root"> = { root: undefined };
  return paths as ProjectPaths;
}

/** A fresh store, as a FluxIQ instance with the web domain registered carries it. Share it between owners to stand for one host's storage. */
export function coreBuildStateOwner(domainBuildState = new AutomationStudioDomainBuildStateStore(memoryPaths)): CoreBuildStateOwner {
  return {
    domains: { maybeGet: (domainId: string) => (domainId === WEB_AUTOMATION_DOMAIN_ID ? {} : undefined) },
    programs: { automationStudio: { domainBuildState } }
  };
}

/** The web domain's view of a store: a fresh one, or `owner`'s. */
export function coreBuildStateStore(owner: CoreBuildStateOwner = coreBuildStateOwner()): AutomationStudioDomainBuildState {
  return automationStudioDomainBuildState(owner, WEB_AUTOMATION_DOMAIN_ID);
}

/** `store` as the domain reaches it, counting the reads that reach it (t1125: what shows a memory was let go and read back). */
export function countingBuildStateStore(store: AutomationStudioDomainBuildState = coreBuildStateStore()): { store: AutomationStudioDomainBuildState; reads: { count: number } } {
  const reads = { count: 0 };
  const get: AutomationStudioDomainBuildState["get"] = (scope, key) => {
    reads.count += 1;
    return store.get(scope, key);
  };
  return { store: { domainId: store.domainId, get, put: (scope, key, value) => store.put(scope, key, value), drop: (scope, key) => store.drop(scope, key) }, reads };
}
