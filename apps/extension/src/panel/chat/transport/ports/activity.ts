import type { ChatActivityPort, ChatResult } from "@fluxiq/ui-components";
import { ACTIVITY_MESSAGES } from "../../../../shared/activity/index";
import type { PanelStore } from "../../../state";
import { asRecord, stateOf } from "../reply";
import { createStoryHold } from "./story-hold";

/** What the runtime's broadcast is heard through: every message, answering an unsubscribe. */
export type RuntimeListen = (listener: (message: unknown) => void) => () => void;

/**
 * FluxIQ's live activity: read and set through the background, pushed by its
 * broadcast. The background tells the work's story in parts; here they are put
 * together, so the chat's state carries the whole of it (`history`).
 */
export function activityPort(request: PanelStore["request"], listen: RuntimeListen): ChatActivityPort {
  const held = createStoryHold();
  const listeners = new Set<(state: unknown) => void>();
  let reading = 0;
  /** The last state pushed while a read was out: told again once that read brought the start of the story. */
  let pushedMeanwhile: unknown;

  /** A state with the story this panel holds; one that tells no story, or carries its own, is left as it is. */
  function whole(state: unknown): unknown {
    const record = asRecord(state);
    const history = held.history();
    if (record === undefined || history === undefined || record.history !== undefined) return state;
    const { story: _part, ...rest } = record;
    return { ...rest, history };
  }

  async function read(): Promise<ChatResult<{ state?: unknown }>> {
    reading += 1;
    pushedMeanwhile = undefined;
    let result: ChatResult<{ state?: unknown }>;
    try {
      result = stateOf(await request({ type: ACTIVITY_MESSAGES.read }));
      if (result.ok) held.take(asRecord(result.value.state)?.story);
    } finally {
      reading -= 1;
    }
    if (!result.ok) return result;
    // A push that came meanwhile is newer than this answer, and did not have the story's start.
    if (pushedMeanwhile !== undefined) for (const listener of [...listeners]) listener(whole(pushedMeanwhile));
    return { ...result, value: { ...result.value, state: whole(result.value.state) } };
  }

  return {
    read,
    subscribe: (listener) => {
      listeners.add(listener);
      const unlisten = listen((message) => {
        const pushed = asRecord(message);
        if (pushed?.type !== ACTIVITY_MESSAGES.changed) return;
        const follows = held.take(asRecord(pushed.state)?.story);
        if (reading > 0) pushedMeanwhile = pushed.state;
        listener(whole(pushed.state));
        // A part was missed: the story is read again, and told with the last state pushed.
        if (!follows && reading === 0) void readAgain(pushed.state);
      });
      return () => {
        listeners.delete(listener);
        unlisten();
      };
    },
    setOverlay: async (overlay) => {
      const result = stateOf(await request({ type: ACTIVITY_MESSAGES.setOverlay, overlay }));
      return result.ok ? { ...result, value: { ...result.value, state: whole(result.value.state) } } : result;
    }
  };

  async function readAgain(state: unknown): Promise<void> {
    try {
      const reply = read();
      pushedMeanwhile = state;
      await reply;
    } catch {
      /* best-effort: the background did not answer; the next push that does not follow asks again */
    }
  }
}
