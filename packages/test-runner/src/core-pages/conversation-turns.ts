/** One request for a page of a conversation's turns. */
export type ConversationTurnsRequest = Readonly<{ limit: number; sinceTurnId?: string }>;

/** Core's page size for a conversation read; asking for more reads no faster. */
const TURN_PAGE = 200;

/**
 * Every turn of one conversation, oldest first, read a page at a time until Core
 * says there is no more (`hasMore`). The read never stops at a count of pages:
 * it ends when Core ends it. A last turn Core already gave in this read (the same
 * one again, or a cycle of any length) is a thread that loops, and is thrown as
 * one (t1131 finding 22), not read for ever.
 *
 * `read` makes one `get-conversation` call (or the extension's relay of it) and
 * returns its payload (`{ conversation: { turns, hasMore } }`).
 */
export async function readConversationTurns(read: (request: ConversationTurnsRequest) => Promise<unknown>): Promise<Record<string, unknown>[]> {
  const turns: Record<string, unknown>[] = [];
  let sinceTurnId: string | undefined;
  const given = new Set<string>();
  for (;;) {
    const payload = await read({ limit: TURN_PAGE, ...(sinceTurnId === undefined ? {} : { sinceTurnId }) });
    const conversation = isRecord(payload) && isRecord(payload.conversation) ? payload.conversation : {};
    const page = Array.isArray(conversation.turns) ? conversation.turns.filter(isRecord) : [];
    turns.push(...page);
    const last = page.at(-1)?.turnId;
    if (conversation.hasMore !== true || typeof last !== "string") return turns;
    if (given.has(last)) throw new Error("Core's conversation read does not end: it gave a turn it had already given in this read, so the thread loops.");
    given.add(last);
    sinceTurnId = last;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
