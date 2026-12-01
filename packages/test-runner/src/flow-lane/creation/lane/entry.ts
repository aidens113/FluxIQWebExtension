import type { CreatedFlowChat, CreatedFlowChatWait } from "../chat/index.js";

/**
 * How the created-Flow lane's first FluxNode run is started.
 *
 * - `chat`, the way a person starts one and the only way a run can pass: the task's
 *   instruction is typed into the extension's chat window beside the page, and the chat
 *   hands it to Core, which runs it as a FluxNode (`followChatFluxNodeRun`).
 *   `authorizeChat` installs the run's model key in the person's Secret Keys and
 *   selects the run's project in the panel before anything is typed.
 * - `direct-api`, test-only (`--direct-api-build`): the Lab runs the same task as a
 *   FluxNode of its own through `@fluxiq/sdk` (`runLabFluxNodeAttempts`), never touching
 *   the chat. It is still a FluxNode run, the only way into Core, but nobody asked for it
 *   in the chat, so a run started this way is never counted as a pass (`run-scenario.ts`).
 *   `authorize` installs the same key.
 */
export type CreatedFlowLaneEntry =
  | Readonly<{ kind: "chat"; chat: CreatedFlowChat; authorizeChat: () => Promise<void>; wait?: CreatedFlowChatWait }>
  | Readonly<{ kind: "direct-api"; authorize: () => Promise<void> }>;
