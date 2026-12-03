import type { ExistingFluxIQControlClient } from "../existing-fluxiq-control.js";
import { readConversationTurns } from "../core-pages/index.js";
import { LAB_PROJECT_DOMAIN_ID } from "../flow-lane/index.js";

/** A turn as `get-conversation` returns it, with only what the claims read. */
export type ThreadTurn = {
  turnId: string;
  ordinal: number;
  author: string;
  text: string;
  ask: { askId: string; kind: string; status: string; answer: { kind: string; value?: unknown } | null } | null;
  attachment: { kind: string; ref: string } | null;
};

export type ThreadReader = {
  /** Every turn of the thread, oldest first, read through Core's `get-conversation` as the signed-in person. */
  turns(conversationId: string): Promise<ThreadTurn[]>;
  /** Polls the thread until `found` picks something out of it, or fails once it has stood still for `timeoutMs`, naming what it was waiting for. */
  waitFor<T>(conversationId: string, what: string, found: (turns: ThreadTurn[]) => T | undefined, timeoutMs?: number): Promise<T>;
};

/**
 * Reads a chat thread the way FluxIQ's own web panel does, with the person's
 * session rather than the extension's token, so what the extension did is
 * checked against Core's record and not against the extension's own account.
 */
export function threadReader(control: Pick<ExistingFluxIQControlClient, "automationStudioCall">, projectId: string, domainId: string = LAB_PROJECT_DOMAIN_ID): ThreadReader {
  async function turns(conversationId: string): Promise<ThreadTurn[]> {
    // Core holds a conversation read to the project's domain, and refuses one made without it ("project is unavailable in this domain scope").
    return await readConversationTurns((page) => control.automationStudioCall("get-conversation", { projectId, conversationId, ...page }, {}, domainId)) as ThreadTurn[];
  }
  return {
    turns,
    async waitFor(conversationId, what, found, timeoutMs = 60_000) {
      // The bound is how long the thread may stand still, not how long Core may take: a turn arriving, or the last one growing, is progress.
      let deadline = Date.now() + timeoutMs;
      let last: ThreadTurn[] = [];
      let standing = "";
      for (;;) {
        last = await turns(conversationId);
        const now = `${last.length}:${last.at(-1)?.turnId ?? ""}:${last.at(-1)?.text?.length ?? 0}`;
        if (now !== standing) deadline = Date.now() + timeoutMs;
        standing = now;
        const value = found(last);
        if (value !== undefined) return value;
        if (Date.now() >= deadline) throw new Error(`Timed out after ${timeoutMs} ms with no change in the thread, waiting for ${what}; the thread had ${last.length} turn(s), the last by ${last.at(-1)?.author ?? "nobody"}: ${JSON.stringify(last.at(-1)?.text?.slice(0, 200) ?? "")}`);
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    },
  };
}
