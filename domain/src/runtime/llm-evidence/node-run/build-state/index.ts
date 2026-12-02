// Barrel for the build a call belongs to, as Core says (`./build-key.ts`), and
// the memories a build keeps across calls, held here and in Core's store
// (`./memory.ts`, `./persistence.ts`, t728), the failures to keep them, said
// on the call's diagnostic (`./failure-diagnostic.ts`, t1124), and the build
// Core ended, which every memory lets go of here (`./ended-build.ts`, t1125).
export { webNodeBuildOf, webNodeBuildSlot, type WebNodeBuildKey, type WebNodeOpening } from "./build-key";
export { webNodeSlotOfEndedBuild, type WebNodeEndedBuild } from "./ended-build";
export { webNodeBuildStateDiagnostic } from "./failure-diagnostic";
export { createWebNodeBuildMemory, type WebNodeBuildMemory } from "./memory";
export { createWebNodeBuildStatePersistence, type WebNodeBuildStateFailure, type WebNodeBuildStatePersistence, type WebNodeBuildStateSource } from "./persistence";
