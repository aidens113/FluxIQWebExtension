// The story of the work as the panels are told it: `UnitHistory` (`fluxiq/ui`)
// keeps it, and this says it in parts. Every panel hears every part, so there is
// one line of what has been told: a part says what came after it, and a panel
// that opens begins again from the start, which the panels already open skip
// (they hold those rows). Nothing is ever left out of a part to make it fit;
// what does not fit goes in the next. A row is told even when its unit was let
// go before it could be: the panel that was watching it sees its end.

import { UnitHistory, type UnitHistoryRow } from "fluxiq/ui";
import type { ActivityStoryPart, ClientGatewayActivity } from "../../shared/activity/index";

/** The most one part carries, in characters of its rows: well under what the browser passes in one message. */
const STORY_PART_MAX_CHARS = 4 * 1024 * 1024;

export class WorkStory {
  private readonly history = new UnitHistory();
  private readonly worker = crypto.randomUUID();
  /** The number of the last row accepted. */
  private last = 0;
  /** The number of the last row told. */
  private told = 0;
  /** The rows not told yet, oldest first. */
  private waiting: UnitHistoryRow[] = [];
  private released: string[] = [];

  constructor(private readonly partChars = STORY_PART_MAX_CHARS) {}

  accept(event: ClientGatewayActivity): void {
    const accepted = this.history.accept(event);
    this.released.push(...accepted.released);
    if (!accepted.kept) return;
    this.last += 1;
    this.waiting.push({ order: this.last, event });
  }

  /** The start of the whole story. What did not fit it, and what the panels already open had not been told, is told next. */
  start(): ActivityStoryPart {
    const rows = this.fitting(this.history.after(0));
    const whole = this.history.after(rows.at(-1)?.order ?? 0).length === 0;
    const through = whole ? this.last : rows.at(-1)!.order;
    this.told = Math.min(this.told, through);
    const untold = new Map([...this.waiting, ...this.history.after(this.told)].map((row) => [row.order, row]));
    this.waiting = [...untold.values()].sort((left, right) => left.order - right.order);
    return { worker: this.worker, after: 0, through, rows, released: [] };
  }

  /** What has not been told yet, and the units let go meanwhile, once no row of theirs is left to tell. */
  next(): ActivityStoryPart {
    const after = this.told;
    const rows = this.fitting(this.waiting);
    this.waiting = this.waiting.slice(rows.length);
    const whole = this.waiting.length === 0;
    this.told = whole ? this.last : rows.at(-1)!.order;
    const released = whole ? this.released : [];
    if (whole) this.released = [];
    return { worker: this.worker, after, through: this.told, rows, released };
  }

  /** Whether there is more to tell than has been. */
  untold(): boolean {
    return this.waiting.length > 0;
  }

  /** The first of `rows`, as many as one part carries, and one at least. */
  private fitting(rows: readonly UnitHistoryRow[]): UnitHistoryRow[] {
    const fitting: UnitHistoryRow[] = [];
    let chars = 0;
    for (const row of rows) {
      chars += JSON.stringify(row).length;
      if (fitting.length > 0 && chars > this.partChars) break;
      fitting.push(row);
    }
    return fitting;
  }
}
