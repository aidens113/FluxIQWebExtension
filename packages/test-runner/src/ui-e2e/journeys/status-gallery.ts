// A gallery of the chat's live status line in the kinds a provider-free run cannot produce on its own (a model
// service that does not answer, a site asking for a slower pace, a person's answer awaited).
//
// The REAL extension side panel is rendered and fed a display through the extension's own message path: a
// second extension page sends the runtime message the background broadcasts, `fluxiq.activity.changed` with
// `{ state }`, and the panel's activity port hears it exactly as it hears the background. The texts are the ones Core
// words (`activityStatusWords`). Each kind gets one pair of shots, `gallery-NN-<kind>.png` (the line) and
// `gallery-NN-<kind>-panel.png` (the whole panel), and the run's `index.json` lists the run's own statuses under `run` and these under `gallery`. Evidence beside the journey: a shot that cannot be taken is recorded as skipped.
import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";

type GalleryEntry = Readonly<{ kind: string; text: string; seconds?: number; step: boolean; shownSeconds: number }>;

/** One per kind; `shownSeconds` is how long the status has already lasted, so its timer shows. */
export const STATUS_GALLERY: readonly GalleryEntry[] = [
  { kind: "thinking", text: "Thinking about the next step", step: true, shownSeconds: 4 },
  { kind: "thinking-result-check", text: "Checking the result", step: true, shownSeconds: 3 },
  { kind: "humanness", text: "Pausing like a person would (humanness setting)", seconds: 6, step: true, shownSeconds: 3 },
  { kind: "page_loading", text: "Waiting for the page to finish loading", seconds: 10, step: true, shownSeconds: 3 },
  { kind: "site_pace", text: "Slowing down: the site asked FluxIQ to wait", seconds: 8, step: true, shownSeconds: 4 },
  { kind: "retrying", text: "Trying again: the page changed before the press", seconds: 5, step: true, shownSeconds: 3 },
  { kind: "model_service", text: "Waiting for the AI service to answer", step: true, shownSeconds: 5 },
  { kind: "person", text: "Waiting for you: finish the check on the page", step: false, shownSeconds: 4 },
  { kind: "acting", text: "Pressing “Next page”", step: true, shownSeconds: 4 },
  { kind: "starting", text: "Starting…", step: false, shownSeconds: 0 },
];

export type StatusGalleryRecord = Readonly<{ group: "gallery"; kind: string; text: string; shown: string; file: string | null; panelFile: string | null; skipped?: string }>;

function activityState(entry: GalleryEntry, now: number) {
  const kind = entry.kind.startsWith("thinking") ? "thinking" : entry.kind;
  const person = kind === "person";
  return {
    current: null,
    recent: [],
    overlay: "collapsed",
    live: true,
    display: {
      activityId: "run:gallery",
      subjectKind: "run",
      phase: person ? "paused" : "running",
      headline: person ? "Waiting for you: finish the check on the page" : "Running your Flow",
      detail: entry.text,
      step: entry.step ? { index: 2, count: 5 } : null,
      working: !person,
      outcome: person ? "waiting" : null,
      sequence: 1,
      kind: kind === "starting" ? "starting" : "action",
      status: { kind, text: entry.text, sinceMs: now - entry.shownSeconds * 1000, ...(entry.seconds === undefined ? {} : { seconds: entry.seconds }) },
    },
  };
}

/** Feeds the panel each display in turn from a second extension page and photographs its status line. */
export async function photographStatusGallery(input: { extensionPage: Page; directory: string }): Promise<readonly StatusGalleryRecord[]> {
  const { extensionPage, directory } = input;
  await mkdir(directory, { recursive: true });
  const sender = await extensionPage.context().newPage();
  const records: StatusGalleryRecord[] = [];
  try {
    await sender.goto(extensionPage.url(), { waitUntil: "domcontentloaded" });
    for (const entry of STATUS_GALLERY) {
      const index = records.length + 1;
      const base = `gallery-${String(index).padStart(2, "0")}-${entry.kind}`;
      try {
        await sender.evaluate(async (state: unknown) => {
          const scope = globalThis as unknown as { chrome: { runtime: { sendMessage(message: unknown): Promise<unknown> } } };
          await scope.chrome.runtime.sendMessage({ type: "fluxiq.activity.changed", state });
        }, activityState(entry, Date.now()));
        const line = extensionPage.locator(".chat-work-now").first();
        await line.waitFor({ state: "visible", timeout: 5_000 });
        await extensionPage.waitForFunction(
          (expected: string) => (globalThis as unknown as { document: { querySelector(selector: string): { textContent: string | null } | null } }).document.querySelector(".chat-work-now")?.textContent?.includes(expected) === true,
          entry.text.replace(/…$/u, ""),
          { timeout: 5_000 },
        );
        const shown = (await line.innerText()).replace(/\s+/gu, " ").trim();
        const file = path.join(directory, `${base}.png`);
        const panelFile = path.join(directory, `${base}-panel.png`);
        await line.screenshot({ path: file, type: "png", timeout: 5_000 });
        await extensionPage.screenshot({ path: panelFile, type: "png", timeout: 5_000 });
        records.push({ group: "gallery", kind: entry.kind, text: entry.text, shown, file, panelFile });
      } catch (error) {
        records.push({ group: "gallery", kind: entry.kind, text: entry.text, shown: "", file: null, panelFile: null, skipped: error instanceof Error ? error.message.slice(0, 200) : "capture failed" });
      }
    }
  } finally {
    await sender.close();
  }
  return records;
}
