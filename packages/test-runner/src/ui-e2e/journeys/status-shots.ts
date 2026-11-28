// The chat's live status line, photographed as it changes while a journey's run is going.
//
// The extension's chat shows what the run is doing in one line, `.chat-work-now` in the work header. A
// watcher polls that element and, each time its leading sentence is one it has not shown yet, takes the
// element's own picture and a picture of the whole extension panel beside it: at most one pair per
// distinct sentence and `STATUS_SHOT_LIMIT` pairs in all. The files go to
// `<workspace>/ui-e2e-screenshots/statuses/NN-<slug>.png` (the whole panel as `NN-<slug>-panel.png`), with
// each sentence's full text in `index.json`. Like every journey screenshot this is evidence beside the
// journey: a capture that fails is recorded as skipped, and nothing here fails a journey.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";

export const STATUS_SHOT_LIMIT = 20;
const STATUS_LINE = ".chat-work-now";
const POLL_MS = 150;

export type StatusShotRecord = Readonly<{
  index: number;
  /** The status line's text as shown. */
  text: string;
  /** Its leading sentence: the key a status is photographed once under. */
  sentence: string;
  file: string | null;
  panelFile: string | null;
  skipped?: string;
}>;

/** The first sentence of a status line, whitespace folded. */
export function leadingSentence(text: string): string {
  const folded = text.replace(/\s+/gu, " ").trim();
  return /^.*?[.!?](?=\s|$)/u.exec(folded)?.[0] ?? folded;
}

/** A file-name slug for a sentence. */
export function statusSlug(sentence: string): string {
  return sentence.toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, "").slice(0, 48) || "status";
}

export type StatusWatcher = Readonly<{ stop(): Promise<readonly StatusShotRecord[]> }>;

/** Starts watching the extension chat's status line; `stop()` ends the watch and resolves to what was photographed. */
export function watchStatusLine(input: { extensionPage: Page; directory: string; limit?: number; pollMs?: number }): StatusWatcher {
  const { extensionPage, directory } = input;
  const limit = input.limit ?? STATUS_SHOT_LIMIT;
  const taken: StatusShotRecord[] = [];
  const seen = new Set<string>();
  let stopped = false;
  const writeIndex = () => writeFile(path.join(directory, "index.json"), `${JSON.stringify(taken, null, 2)}\n`);
  const loop = (async () => {
    while (!stopped && taken.length < limit) {
      try {
        const line = extensionPage.locator(STATUS_LINE).first();
        const text = await line.count() ? (await line.innerText({ timeout: 500 })).replace(/\s+/gu, " ").trim() : "";
        const sentence = leadingSentence(text);
        if (sentence && !seen.has(sentence)) {
          seen.add(sentence);
          const index = taken.length + 1;
          const base = `${String(index).padStart(2, "0")}-${statusSlug(sentence)}`;
          const file = path.join(directory, `${base}.png`);
          const panelFile = path.join(directory, `${base}-panel.png`);
          try {
            await mkdir(directory, { recursive: true });
            await line.screenshot({ path: file, type: "png", timeout: 5_000 });
            await extensionPage.screenshot({ path: panelFile, type: "png", timeout: 5_000 });
            taken.push({ index, text, sentence, file, panelFile });
          } catch (error) {
            taken.push({ index, text, sentence, file: null, panelFile: null, skipped: error instanceof Error ? error.message : "capture failed" });
          }
          await writeIndex();
        }
      } catch {
        /* best-effort: the line may be gone between the poll and the read, or the index unwritable; the next poll looks again */
      }
      await new Promise(resolve => setTimeout(resolve, input.pollMs ?? POLL_MS));
    }
  })();
  return {
    async stop() {
      stopped = true;
      await loop;
      await writeIndex();
      return taken;
    },
  };
}
