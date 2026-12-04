// What the host runtime keeps beside the state refs it gives Core, and how long
// it keeps it: for one run, until Core says that run has ended (`./run-lives.ts`).
export { createWebStateRefMemory, type WebStateRef, type WebStateRefMemory } from "./ref-memory";
export { createWebRunLives, type WebAttemptScope, type WebInvocationScope, type WebRunLives } from "./run-lives";
