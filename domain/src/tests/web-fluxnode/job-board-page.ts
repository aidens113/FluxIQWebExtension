// The page a web FluxNode test client shows: the search page of the job-board scenario, one of the Lab's ten
// realistic scenarios, as a paired browser would capture it. Searching lists two jobs, each with its own Save
// control, and "More jobs" moves to the next page of results. Nothing here is a scenario's expected answer.
//
// The site can change under a saved Flow, as a real one does: `site.reversed` lists the jobs the other way round
// (each Save control's id is its position, so the id a Flow saved then names the other job), and `site.search`
// moves or renames the search control, and `site.gone` takes jobs off the listing. A visit (`reset`) never undoes a
// change to the site.

import type { JsonObject } from "fluxiq/core";

export const JOB_BOARD_SCENARIO = "job-board";
export const JOB_BOARD_SITE = "job-board.example";
export const JOB_BOARD_START = `https://${JOB_BOARD_SITE}/search`;

/** The jobs listed, by a key of their own (never shown): what `state.saved` holds. */
export const JOB_BOARD_LISTINGS = [
  { key: "analyst", title: "Junior data analyst", place: "Riverside" },
  { key: "warehouse", title: "Warehouse lead", place: "Northgate" }
] as const;

/** What the visitor did on the page: kept per visit. */
export type JobBoardPageState = { searched: boolean; saved: string[]; page: number };
/** How the site is built: kept across visits. */
export type JobBoardSite = { reversed: boolean; search: { id: string; text: string }; gone: string[] };

export type JobBoardPage = {
  state: JobBoardPageState;
  site: JobBoardSite;
  /** The page as `web.dom.capture_snapshot` answers it. */
  snapshot(): JsonObject;
  /** The page after the browser carried out `actionType` with `parameters`; false where the browser found no target for it. */
  apply(actionType: string, parameters: JsonObject): boolean;
  /** Back to a fresh search page. */
  reset(): void;
};

export function jobBoardPage(): JobBoardPage {
  const state: JobBoardPageState = { searched: false, saved: [], page: 1 };
  const site: JobBoardSite = { reversed: false, search: { id: "search", text: "Search jobs" }, gone: [] };
  const listed = () => (site.reversed ? [...JOB_BOARD_LISTINGS].reverse() : [...JOB_BOARD_LISTINGS]).filter((listing) => !site.gone.includes(listing.key));
  const page: JobBoardPage = {
    state, site,
    snapshot: () => ({
      url: JOB_BOARD_START, title: "Job board", text: state.searched ? `${listed().length} jobs found, page ${state.page}` : "Find your next job",
      viewport: { width: 1200, height: 800, scrollX: 0, scrollY: 0 },
      interactiveElements: [
        { tagName: "button", selector: `#${site.search.id}`, visibleText: site.search.text, attributes: { id: site.search.id, type: "submit" } },
        // A saved job is said in the page's own count, never by the control's words: a control whose words flip
        // ("Save job" to "Saved") is drafted as a stated toggle, which this fixture does not set out to prove.
        ...(state.saved.length ? [{ tagName: "a", selector: "#saved-jobs", visibleText: `Saved jobs (${state.saved.length})`, attributes: { id: "saved-jobs", href: "/saved" } }] : []),
        ...(state.searched ? listed().map((listing, index) => ({
          tagName: "button", selector: `#save-${index + 1}`, visibleText: "Save job", attributes: { id: `save-${index + 1}` },
          context: { record: { text: `${listing.title} ${listing.place} page ${state.page}` } }
        })) : []),
        ...(state.searched ? [{ tagName: "button", selector: "#more", visibleText: "More jobs", attributes: { id: "more" } }] : [])
      ]
    }),
    apply: (actionType, parameters) => {
      if (actionType === "web.browser.navigate") page.reset();
      if (actionType === "web.dom.next_page") state.page += 1;
      if (actionType !== "web.dom.click") return true;
      // The browser finds a press's control as the extension's content script does: by its selector where that still
      // names it, else by the recorded element's own words and kind (`apps/extension/src/content/action-runtime/
      // resolve-target.ts`); a press that carries the record its control sat in acts in that record, wherever the
      // record now stands, and nowhere when the record is gone (`identity/record.ts`).
      const element = parameters.element as { tagName?: unknown; visibleText?: unknown; context?: { record?: { text?: unknown } } } | undefined;
      const recorded = element?.context?.record?.text;
      if (parameters.selector === `#${site.search.id}` || (element?.tagName === "button" && element.visibleText === site.search.text)) {
        state.searched = true;
        return true;
      }
      // Before a search the search control is the page's only control.
      if (!state.searched) return false;
      if (parameters.selector === "#more" || parameters.selector === "#saved-jobs") return true;
      const shown = (listing: (typeof JOB_BOARD_LISTINGS)[number]) => `${listing.title} ${listing.place} page ${state.page}`;
      const position = /^#save-(\d+)$/u.exec(String(parameters.selector))?.[1];
      const listing = typeof recorded === "string" ? listed().find((each) => shown(each) === recorded) : position === undefined ? undefined : listed()[Number(position) - 1];
      if (!listing) return false;
      if (!state.saved.includes(listing.key)) state.saved.push(listing.key);
      return true;
    },
    reset: () => {
      state.searched = false;
      state.saved = [];
      state.page = 1;
    }
  };
  return page;
}
