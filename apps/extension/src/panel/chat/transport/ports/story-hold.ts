// The story of the work as this panel holds it, put together from the parts the
// background tells (`background/activity/work-story.ts`).
//
// The page owns it: it is held while the panel is open. A unit the background let
// go stays here while it spoke through a conversation, since that is a chat the
// person is reading; one that spoke through none (a schedule's run) goes too, so
// a panel left open does not gather every run.

import type { ActivityStoryPart, ClientGatewayActivity } from "../../../../shared/activity/index";
import { asRecord } from "../reply";

/** The parts held. */
export type StoryHold = {
  /** Takes a part, if it is one. False: it does not follow what is held, so a part was missed and the story must be read from its start. */
  take(part: unknown): boolean;
  /** Every event held, oldest first; undefined before any part came. */
  history(): ClientGatewayActivity[] | undefined;
};

export function createStoryHold(): StoryHold {
  let worker: string | undefined;
  let through = 0;
  let rows: ActivityStoryPart["rows"] = [];
  let early: ActivityStoryPart[] = [];
  let events: ClientGatewayActivity[] | undefined;

  function follow(part: ActivityStoryPart): void {
    const added = part.rows.filter((row) => row.order > through);
    if (added.length > 0) rows = [...rows, ...added];
    const spoken = new Set(part.released.length === 0 ? [] : rows.flatMap((row) => row.event.conversationId === undefined ? [] : [row.event.activityId]));
    const gone = new Set(part.released.filter((unit) => !spoken.has(unit)));
    if (gone.size > 0) rows = rows.filter((row) => !gone.has(row.event.activityId));
    if (added.length > 0 || gone.size > 0 || events === undefined) events = rows.map((row) => row.event);
    through = Math.max(through, part.through);
  }

  return {
    take(value) {
      const part = storyPart(value);
      if (part === undefined) return true;
      if (part.worker !== worker) {
        // Another worker: what an earlier one told is another story.
        worker = part.worker;
        through = 0;
        rows = [];
        early = [];
        events = undefined;
      }
      if (part.after > through) {
        early.push(part);
        return false;
      }
      follow(part);
      const waiting = early.sort((left, right) => left.after - right.after);
      early = [];
      for (const next of waiting) {
        if (next.after <= through) follow(next);
        else early.push(next);
      }
      return true;
    },
    history: () => events
  };
}

function storyPart(value: unknown): ActivityStoryPart | undefined {
  const part = asRecord(value);
  if (part === undefined || typeof part.worker !== "string" || typeof part.after !== "number" || typeof part.through !== "number") return undefined;
  if (!Array.isArray(part.rows) || !Array.isArray(part.released)) return undefined;
  return part as unknown as ActivityStoryPart;
}
