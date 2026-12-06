import type { EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import type { TestEnvironmentTransition } from "@fluxiq/client-gateway-websocket";
import type { AutomationStudioLlmTaskRequest } from "fluxiq/automation";
import type { JsonObject, JsonValue } from "fluxiq/core";
import { webEnvironment } from "../index";

export const JOB_BOARD_SCENARIO = "job-board";
export const JOB_BOARD_SITE = "job-board.example";
export const JOB_BOARD_START = `https://${JOB_BOARD_SITE}/search`;
export const SAVE_JOB_GOAL = "Search the job listings and save the first job listed.";

export const JOB_BOARD_LISTINGS = [
  { key: "analyst", title: "Junior data analyst", place: "Riverside" },
  { key: "warehouse", title: "Warehouse lead", place: "Northgate" }
] as const;

type Listing = (typeof JOB_BOARD_LISTINGS)[number];

export function jobBoardSpec(name: string, options: { checked?: boolean; judge?: "off" | "auto" } = {}) {
  return {
    name,
    runtime: webEnvironment.runtime,
    goal: SAVE_JOB_GOAL,
    start: JOB_BOARD_START,
    scope: { sites: [JOB_BOARD_SITE], acts: ["change"] as ("change" | "send" | "money" | "delete")[] },
    hasCheck: options.checked ?? false,
    options: { judge: options.judge ?? "off" }
  };
}

function searchControl(): EnvironmentNode {
  return {
    ref: "0:search",
    attributes: { kind: "button", text: "Search jobs", role: "button", tag: "button", elementId: "search", selector: "#search" },
    actions: ["click"]
  };
}

function rowText(listing: Listing): string {
  return `${listing.title} ${listing.place} page 1`;
}

function listingRow(listing: Listing, index: number, control: EnvironmentNode): EnvironmentNode {
  return {
    ref: `0:row-${listing.key}`,
    attributes: { kind: "row", text: rowText(listing), role: "row", tag: "li", selector: `#job-${index + 1}`, recordKey: listing.key },
    children: [control]
  };
}

function clickSaveControl(listing: Listing, index: number): EnvironmentNode {
  return {
    ref: `0:save-${index + 1}`,
    attributes: { kind: "button", text: "Save job", role: "button", tag: "button", elementId: `save-${index + 1}`, selector: `#save-${index + 1}`, recordKey: listing.key },
    actions: ["click"]
  };
}

function checkSaveControl(listing: Listing, index: number, saved: boolean): EnvironmentNode {
  return {
    ref: `0:save-${index + 1}`,
    attributes: {
      kind: "checkbox",
      text: "Save job",
      role: "checkbox",
      tag: "input",
      elementId: `save-${index + 1}`,
      selector: `#save-${index + 1}`,
      recordKey: listing.key,
      checked: saved,
      ...(saved ? {} : { unchecked: true })
    },
    actions: ["check"]
  };
}

function savedCountLink(count: number): EnvironmentNode {
  return {
    ref: "0:saved-jobs",
    attributes: { kind: "link", text: `Saved jobs (${count})`, link: "/saved", href: `https://${JOB_BOARD_SITE}/saved`, role: "link", tag: "a", elementId: "saved-jobs", selector: "#saved-jobs" },
    actions: ["click"]
  };
}

function view(title: string, nodes: EnvironmentNode[]): EnvironmentView {
  return { settled: true, context: { url: JOB_BOARD_START, title }, nodes };
}

export function jobBoardWorld(): { screens: Record<string, EnvironmentView>; on: TestEnvironmentTransition[]; start: string } {
  const searchedList: EnvironmentNode = {
    ref: "0:list",
    attributes: { kind: "list", text: "2 jobs found, page 1", role: "list", tag: "ul", selector: "#jobs" },
    children: JOB_BOARD_LISTINGS.map((listing, index) => listingRow(listing, index, clickSaveControl(listing, index)))
  };
  return {
    start: "initial",
    screens: {
      initial: view("Job board - Find your next job", [searchControl()]),
      searched: view("Job board - 2 jobs found, page 1", [searchControl(), searchedList]),
      savedAnalyst: view("Job board - Saved analyst", [searchControl(), savedCountLink(1), searchedList]),
      savedWarehouse: view("Job board - Saved warehouse", [searchControl(), savedCountLink(1), searchedList])
    },
    on: [
      { action: "navigate", params: { url: JOB_BOARD_START }, to: "initial" },
      { action: "click", from: "initial", target: "0:search", to: "searched" },
      { action: "click", from: "searched", target: "0:save-1", to: "savedAnalyst" },
      { action: "click", from: "searched", target: "0:save-2", to: "savedWarehouse" }
    ]
  };
}

export function togglingJobBoardWorld(over: { alreadySaved?: boolean } = {}): { screens: Record<string, EnvironmentView>; on: TestEnvironmentTransition[]; start: string } {
  const listWith = (savedKeys: readonly string[]): EnvironmentNode => ({
    ref: "0:list",
    attributes: { kind: "list", text: "2 jobs found, page 1", role: "list", tag: "ul", selector: "#jobs" },
    children: JOB_BOARD_LISTINGS.map((listing, index) => listingRow(listing, index, checkSaveControl(listing, index, savedKeys.includes(listing.key))))
  });
  return {
    start: over.alreadySaved ? "initialSaved" : "initial",
    screens: {
      initial: view("Job board - Find your next job", [searchControl()]),
      searched: view("Job board - 2 jobs found, page 1", [searchControl(), listWith([])]),
      saved: view("Job board - 2 jobs found, page 1", [searchControl(), savedCountLink(1), listWith(["analyst"])]),
      initialSaved: view("Job board - Find your next job", [searchControl(), savedCountLink(1)])
    },
    on: [
      { action: "navigate", from: "initial", params: { url: JOB_BOARD_START }, to: "initial" },
      { action: "navigate", from: "searched", params: { url: JOB_BOARD_START }, to: "initial" },
      { action: "navigate", from: "saved", params: { url: JOB_BOARD_START }, to: "initialSaved" },
      { action: "navigate", from: "initialSaved", params: { url: JOB_BOARD_START }, to: "initialSaved" },
      { action: "click", from: "initial", target: "0:search", to: "searched" },
      { action: "click", from: "initialSaved", target: "0:search", to: "saved" },
      { action: "check", from: "searched", target: "0:save-1", params: { checked: true }, to: "saved" },
      { action: "check", from: "searched", target: "0:save-1", params: { checked: false }, to: "searched", data: { skipped: "already_in_state" } },
      { action: "check", from: "saved", target: "0:save-1", params: { checked: true }, to: "saved", data: { skipped: "already_in_state" } },
      { action: "check", from: "saved", target: "0:save-1", params: { checked: false }, to: "searched" }
    ]
  };
}

export function webAction(callId: string, action: string, parameters: JsonObject, consequences: readonly string[] = []): JsonObject {
  return { kind: "tool_call", callId, toolId: "core.run_node", input: { node: `${webEnvironment.id}.${action}`, parameters, consequences: [...consequences] } };
}

export function shownId(request: AutomationStudioLlmTaskRequest, words: string, rowWords?: string): string {
  const views: string[] = [];
  collectViews(request.context as unknown as JsonValue, views);
  for (const viewText of views.reverse()) {
    const lines = viewText.split("\n");
    if (rowWords !== undefined) {
      const rowIndex = lines.findIndex((entry) => entry.includes(rowWords));
      if (rowIndex >= 0) {
        const rowIndent = lines[rowIndex]!.search(/\S/u);
        for (let i = rowIndex + 1; i < lines.length; i += 1) {
          const line = lines[i]!;
          if (line.trim().length > 0 && line.search(/\S/u) <= rowIndent) break;
          if (line.includes(`"${words}"`)) {
            const id = /\[(n[a-z0-9]+)\]/u.exec(line)?.[1];
            if (id !== undefined) return id;
          }
        }
      }
    }
    const line = lines.reverse().find((entry) => entry.includes(`"${words}"`));
    const id = line === undefined ? undefined : /\[(n[a-z0-9]+)\]/u.exec(line)?.[1];
    if (id !== undefined) return id;
  }
  throw new Error(`no view sent to model shows "${words}"${rowWords === undefined ? "" : ` under "${rowWords}"`}`);
}

function collectViews(value: JsonValue | undefined, into: string[]): void {
  if (Array.isArray(value)) {
    for (const each of value) collectViews(each, into);
    return;
  }
  if (typeof value !== "object" || value === null) return;
  for (const [key, inner] of Object.entries(value)) {
    if (key === "view" && typeof inner === "string") into.push(inner);
    else collectViews(inner, into);
  }
}
