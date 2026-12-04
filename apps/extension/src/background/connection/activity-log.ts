// What the panel shows about a session: a short list of recent activity and a
// longer, paged log of one recording.
//
// The log belongs to its recording: it opens when the recording starts, holds
// every entry however long the recording runs, and takes none once the recording
// ends. What it holds stays listed and removable (a person reviews a stopped
// recording) until the next recording starts and empties it. Work done outside a
// recording is in the recent list only, so a worker that never records keeps no log.

import type { ActivityEntry, RecordingLogPage } from "../../shared/protocol";
import { compactObject } from "./value-readers";

const RECENT_ACTIVITY_LIMIT = 20;

export class ActivityLog {
  private readonly recent: ActivityEntry[] = [];
  /** The recording's entries, in the order they happened. */
  private readonly log: ActivityEntry[] = [];
  private recording = false;
  private lastAt: number | undefined;

  lastActivityAt(): number | undefined {
    return this.lastAt;
  }

  recentEntries(): ActivityEntry[] {
    return [...this.recent];
  }

  /** A recording starts: its log is empty and takes every entry until `endRecording`. */
  beginRecording(): void {
    this.log.length = 0;
    this.recording = true;
  }

  /** The recording ended: its log takes nothing more, and stays until the next one starts. */
  endRecording(): void {
    this.recording = false;
  }

  /** Records one entry and answers the id it was given. */
  record(kind: string, label: string, detail?: string, tone: ActivityEntry["tone"] = "neutral"): string {
    const timestamp = Date.now();
    this.lastAt = timestamp;
    const entry = compactObject({
      id: `${kind}.${timestamp}.${Math.random().toString(36).slice(2)}`,
      timestamp,
      kind,
      label,
      detail,
      tone
    });
    this.recent.unshift(entry);
    this.recent.splice(RECENT_ACTIVITY_LIMIT);
    if (this.recording) this.log.push(entry);
    return entry.id;
  }

  /** Removes an entry from the recent list and the log. Answers whether it was there. */
  remove(id: string): boolean {
    const recentIndex = this.recent.findIndex((entry) => entry.id === id);
    if (recentIndex >= 0) this.recent.splice(recentIndex, 1);
    const logIndex = this.log.findIndex((entry) => entry.id === id);
    if (logIndex >= 0) this.log.splice(logIndex, 1);
    return recentIndex >= 0 || logIndex >= 0;
  }

  clearRecent(): void {
    this.recent.length = 0;
  }

  reset(): void {
    this.recent.length = 0;
    this.log.length = 0;
    this.recording = false;
    this.lastAt = undefined;
  }

  page(page: number, pageSize: number): RecordingLogPage {
    const normalizedPageSize = Math.min(100, Math.max(5, Math.floor(pageSize) || 25));
    const normalizedPage = Math.max(1, Math.floor(page) || 1);
    // Newest first: page 1 is the end of the log.
    const end = Math.max(0, this.log.length - (normalizedPage - 1) * normalizedPageSize);
    return {
      items: this.log.slice(Math.max(0, end - normalizedPageSize), end).reverse(),
      page: normalizedPage,
      pageSize: normalizedPageSize,
      total: this.log.length
    };
  }
}
