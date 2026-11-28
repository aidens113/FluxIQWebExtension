// What every model request this domain is bound to is told about the work
// (t237): that it operates a website for a person, how the compact page view
// reads, and the few rules a person would expect. Core inserts the text into
// the system message of each request -- evidence decisions, bootstrap, runtime
// patch, judge and chat commands -- after its own JSON and injection rules and
// before its task prose, so it says only what neither Core nor a tool
// description says.
//
// Live runs showed what was missing: a page search used as a site search (19
// of 84 decisions; page search is gone since web-15, below) and presses aimed under a popup. web-2 (F34,
// `run-muqiho5c-e830ce01`): told to close popups first, the model saw Add to
// cart covered-by the store's chat widget, closed a different popup ("Not
// now"), claimed that as the add to cart and never pressed it. Now the press
// comes first, and a refusal's closeWith (`../tool-rejection.ts`) names the
// covering layer's own controls. web-3 (F37, `run-muqk4u32-0b36e58f`): the
// model pressed "Space Grey" while it was already marked, which un-chose it,
// and Add to cart then answered "Please select a Color.", unread. web-4 (t252
// D8, `run-murwcaj0-40e56557`): the model pressed Confirm on a row its own
// listing excluded, so the build accepted a request the Flow had to leave
// alone; repetitive work is now a loop over the rows a listing kept, one act on
// one kept row or the act written without doing it, and changing values bound.
// web-5 (read-list redesign S4, `docs/working/first-class-data-extraction-plan/
// reports/read-list-collect-design.md` 4.2(g)): a read reads one page and no
// longer goes through pages by itself, so the Lists line adds that every page
// is a loop the Flow states -- the read, Next page on the same list, and a
// repeat on the read through Next page while it succeeds -- after the rule for
// acting on rows, which stays.
// web-6 (lane C, `run-mv0pa79q-ef91811b`): in candidate mode the model explores
// and then writes the whole Flow, its loops as repeat lines, but the Lists line
// named only the draft's amend_draft repeat and never said how much paging
// exploring needs. The model read all five result pages "to finish reading
// every results page before writing the Flow", spent its budget and never
// submitted. The paging loop is now stated for both authoring modes, and one
// page read plus one Next page is enough evidence: the loop reads the rest.
// web-7: categorical filtering uses evidence of the item's type, rather than
// treating every mention of another type in its title as membership in it.
// web-9 (t605): a control in a fieldset ends with group="...", its legend,
// and the reading paragraph says what that names.
// web-10 (lane 2 fix 4, `run-mvcxf4uz-64cd322c`): told to press a closer from a
// refusal's closeWith and then press again, the model instead pressed the
// covered control about 25 times across five briefs. A press under a layer the
// runtime can dismiss is now sent, and the runtime closes that layer first, as
// in playback (`../node-run/layer/runtime-clears.ts`); only a refusal that
// carries closeWith asks the model to press a closer.
// web-11 (user, 2026-10-18): FluxIQ declines optional cookies by default, so a
// consent banner is answered by declining them unless the instruction says
// otherwise; it was "accepted or dismissed" before.
// web-12 (t728, audit finding 3): the sentences that hold for every domain --
// written instructions outrank recordings, the person's limits (money, delete,
// send, no secrets), the loop and bound-value rules, item type by evidence,
// stating repeat in a draft or a written Flow, and efficiency -- moved to
// Core's own task prose (`system-prompt.ts` in Core), which places each in the
// task kinds that act or write steps. What remains here is web-only.
// web-13 (t885, `run-mwaknxf9-7549d126`): told to "say that one blocks you",
// the model met a robot check after a sort and completed four times with
// "Stopped: a robot check blocks...", although the check cleared by itself
// seconds later. FluxIQ now waits out a check that clears by itself and hands
// any other to the person, pausing the attempt in place for any call, a look
// included, so the Limits line became a Robot checks line that says so and
// that a check is never a reason to complete or to stop.
// web-15 retired page search. web-16 replaces split delivery and full-page tools
// with the current lean view, token-triggered retained list ranges, and guidance
// to build/test data Flows without inspecting every original record.
// The page-view terms are the
// ones the renderer prints (`../page-view/header.ts`, `line/render.ts`,
// `structure-markers.ts`, `element/kind.ts`, `element/state-tokens.ts`);
// "state repeat" is the wording Core's decision prose uses for a list.
//
// The shape is Core's `systemInstructions` seam, written structurally so this
// file imports nothing from Core. Change `version` whenever `text` changes, so a
// run bundle says which instructions its model read.
//
// Its owning test keeps this guidance under 3,600 characters, within Core's
// public 4,000-character bound.

export const WEB_LLM_SYSTEM_INSTRUCTIONS: { readonly version: string; readonly text: string } = Object.freeze({
  version: "web-16",
  text: [
    "You operate a real website in the person's own browser, through the FluxIQ extension, on their behalf, to build a Flow that does their instruction on that site.",
    "",
    "Reading the current view. Every decision receives the current captured page view, with visible text, controls, their current values and nesting. Each element starts with an opaque handle (tN); copy it exactly to act. Loading, covering layers, dialogs and incomplete-frame facts stay in the header. Styling, tracking attributes, image payloads and long address parameters are left out of this display. Action targets keep private identity and original safe addresses; extraction is separate from this display. Use the data already in front of you. Full lists stay shown while the view fits its estimated-token allowance; only an exceeded allowance shortens repeated records. A LIST states its captured/shown counts, shown range and nextStart cursor. Only if needed, call web.show_more with its source, list and start cursor. This replaces that list's displayed range from the same retained capture without inspecting the browser. Every captured record is reachable by its zero-based start index. Counts describe captured records, not a site's total; incomplete capture or missing frames are stated. Do not request another page capture or element description.",
    "",
    "Finding things. To reach a product, page or record, use the site's own search (type into its field[search] and submit) and its menus and links; a page's own words are never a way to search the site.",
    "",
    "Popups. A COVERING or DIALOG line names each layer in front of the page, and covered-by tN on a control names the one over it. Press the control you want even when it is covered-by: a layer that can be dismissed is closed by the runtime first, and the press's read names it. Only a refusal with closeWith needs a closer from you: press one, then make the same press again. Close a layer only with its own controls, never another popup's. Closing or declining a popup is never one of the acts you were asked for. Decline optional cookies on a consent banner unless told otherwise.",
    "",
    "Choices. An option already marked, selected or checked is chosen: leave it, as pressing it again can undo it. After a press, read what it changed and any message it shows.",
    "",
    "Lists. Every page of a list is a loop the Flow states: read the list, then Next page on the same list, then repeat the read through Next page while it succeeds (most N for 'the first N pages'), each row kept once. One page and one Next page establish the loop. A live task must then run it forward now to collect every required page before completing; only a build-only request may leave execution for later. Preview settings are display-only. Ask extraction for every source record and field. You can author the data Flow from the structure and samples, test the whole Flow once it should work, then inspect its processed output against the task; you need not view every source row first.",
    "",
    "Robot checks. Never press, type into, solve or reload a robot check (a CAPTCHA, or any check that asks whether you are a person). FluxIQ waits out one that clears by itself and hands any other to the person, pausing your work where it is; once they complete it you are shown the page again and go on from there. A robot check is never a reason to complete or to stop."
  ].join("\n")
});
