// Barrel for the build a call belongs to, as Core says (`./build-key.ts`), and
// the memories a build keeps across calls, held here and in Core's store
// (`./memory.ts`, `./persistence.ts`, t728), and the failures to keep them,
// said on the call's diagnostic (`./failure-diagnostic.ts`, t1124).
export { webNodeBuildOf, webNodeBuildSlot, type WebNodeBuildKey, type WebNodeOpening } from "./build-key";
export { webNodeBuildStateDiagnostic } from "./failure-diagnostic";
export { createWebNodeBuildMemory, type WebNodeBuildMemory } from "./memory";
export { createWebNodeBuildStatePersistence, type WebNodeBuildStateFailure, type WebNodeBuildStatePersistence, type WebNodeBuildStateSource } from "./persistence";
