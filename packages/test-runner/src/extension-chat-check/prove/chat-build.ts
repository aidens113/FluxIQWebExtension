import { connectPanelSessionSdk, followChatFluxNodeRun, type CreatedFlowChatRun, type CreatedFlowChatSdk } from "../../flow-lane/index.js";
import type { ChatCheckContext } from "../types.js";

/** What a person types to have FluxIQ do a task: what it should do, in their words. */
export const CHAT_BUILD_MESSAGE = "Create a flow that lists the name and price of the first three wireless earbuds in the search results";

export type ChatBuildObservation = {
  message: string;
  /** The FluxNode run the chat started for the message, and its evidence once it ended. */
  result: CreatedFlowChatRun;
  checks: Record<string, boolean>;
};

/**
 * Claim 4: a task typed into the real panel's chat becomes a FluxNode run, the one way any client uses Core.
 *
 * The stage types the message into the chat the person sees, finds the run Core started for it, and follows it to its
 * end. This check runs with no model key, which is a setup step rather than a lock (a connected client has model access
 * once a key exists): so the run must end waiting for its setup, say so in its own words, and never claim a result.
 * The SDK is opened over the check's panel session unless one is handed in.
 */
export async function proveChatBuild(context: ChatCheckContext, input: { control: { origin: string; sessionCookieValue(): string }; sdk?: CreatedFlowChatSdk; screenshot: (name: string) => Promise<unknown> }): Promise<ChatBuildObservation> {
  const panel = context.session.panel;
  if (!panel) throw new Error("The chat is not open, so there is nowhere to type");
  const sdk = input.sdk ?? await connectPanelSessionSdk(input.control);
  const result = await followChatFluxNodeRun(sdk, {
    panelInput: panel.input,
    type: text => panel.send(text),
    shows: () => panel.text(),
    picture: async moment => { await input.screenshot(`chat-build-${moment}`).catch(/* best-effort: a picture never decides the claim */ () => undefined); },
  }, { instruction: CHAT_BUILD_MESSAGE }, { startMs: 30_000 });
  const ended = result.evidence.result;
  context.log(`[chat-check] chat run ${result.runId}: ended ${ended?.status ?? "not ended"}, ${result.evidence.attempts.length} attempt(s), ${result.evidence.gaps.length} gap(s)`);
  return {
    message: CHAT_BUILD_MESSAGE,
    result,
    checks: {
      aRunBeganFromTheMessage: true,
      theRunEnded: ended !== undefined,
      noModelMeansNoResult: ended !== undefined && ended.status !== "achieved",
      theRunWaitsForItsSetup: ended?.status === "waiting_for_person" && ended.waitingReason === "setup",
      fluxiqSaidWhy: typeof ended?.waitingFor === "string" && ended.waitingFor.trim() !== "",
    },
  };
}
