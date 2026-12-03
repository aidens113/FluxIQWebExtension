// What the host runtime keeps beside the state refs it gives Core, and how long
// it keeps it: as long as Core holds the ref, or until the attempt it bracketed
// is over.
export { createWebAttemptLife, type WebAttemptLife } from "./attempt-life";
export { createWebStateRefMemory, type WebStateRef, type WebStateRefMemory } from "./ref-memory";
export { createWebWeakIndex, type WebWeakIndex } from "./weak-index";
