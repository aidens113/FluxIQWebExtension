// What the overlay shows for one paced display, decided without a DOM so it
// can be tested in Node.
//
// Every word comes from the background's `ActivityDisplay`, which is already
// paced (`ActivityPacer` from `fluxiq/ui`): the headline names the unit
// of work, the detail is Core's latest event in a person's words (never a tool
// id or result code) at a readable pace, the step
// is the run's. Nothing is inferred or timed here. The one timer in this
// directory is the fade after a finished display, which changes how long the
// last status stays up, not what it says. Only "done" fades (U8 of the t174
// live lane's UI review): a failure stays on the page until new work starts
// or the person hides the overlay, and waiting for the person never fades.
// A detail never says the headline again, either way round: one that only
// repeats it is not drawn (U2), and one that opens with it keeps only what it
// adds (round 5: "Build failed | Build failed: FluxIQ could not finish the
// Flow…"; `detail-beside-headline.ts`). The view is a value: the same display
// gives the same view, so a re-sent status draws nothing new (`status-pill.ts`).
//
// A run held for the person (Take over: `waiting` in phase `paused`) is drawn
// as paused, and its detail says how to let it go on. The overlay takes no
// input by design, and Firefox's popup is closed while the person works on the
// page, so the words point back to the panel.
//
// The mark and its colour follow the headline, not Core's phase: a build is
// amber and a run blue for as long as it works, and only settling changes
// them. Core's phase flips between thinking and exploring every second or two
// during a build, and a mark that flipped with it would be the flicker the
// pacing exists to remove.

import { cutAtWord, type ActivityDisplay, type ActivityOverlayPreference } from "../../shared/activity";
import { detailBesideHeadline } from "./detail-beside-headline";
import { ACTIVITY_PHASE_APPEARANCE, ACTIVITY_UNCONFIRMED_APPEARANCE, type ActivityPhaseAppearance, type ActivityPhaseMark } from "./phase-appearance";

/** The overlay's detail while a run is held for the person. */
const PAUSED_DETAIL = "Open FluxIQ and press Hand back";

/** The most characters of one line the overlay renders, cut where a word ends. The background already bounds it; this bounds a misbehaving sender. */
const MAX_LINE = 160;

export type ActivityOverlayView = {
  mode: "expanded" | "collapsed";
  mark: ActivityPhaseMark;
  accent: string;
  headline: string;
  /** The latest event in a person's words; "" when there is none. */
  detail: string;
  /** "Step 2 of 5", or "Step 7" when a loop has run past the flow's count; "" when there is no step. */
  step: string;
  /** The work finished well: the overlay fades after showing it. A failure, and waiting for the person, stay up. */
  fades: boolean;
};

/** The view for this display under this preference, or `null` when the overlay should not be in the page. */
export function activityOverlayView(display: ActivityDisplay | null, preference: ActivityOverlayPreference): ActivityOverlayView | null {
  if (!display || preference === "hidden") return null;
  const appearance = appearanceOf(display);
  const headline = bounded(display.headline) || appearance.name;
  const detail = isHeld(display) ? PAUSED_DETAIL : bounded(liveLine(display));
  return {
    mode: preference === "collapsed" ? "collapsed" : "expanded",
    mark: appearance.mark,
    accent: appearance.accent,
    headline,
    detail: detailBesideHeadline(headline, detail),
    step: display.working ? stepText(display.step) : "",
    fades: !display.working && display.outcome === "done" && display.unconfirmed !== true
  };
}

/**
 * What the overlay says FluxIQ is doing: while it works, the live status the
 * chat's work header shows (t1099), a wait with "…" after it ("Waiting for the
 * page to finish loading…"), else Core's latest event. The overlay draws each
 * display as it arrives and keeps no clock, so it has no timer; the chat has.
 */
function liveLine(display: ActivityDisplay): string | null {
  const status = display.working ? display.status : null;
  if (!status?.text) return display.detail;
  if (status.kind === "acting" || status.kind === "starting" || /[….]$/u.test(status.text)) return status.text;
  return `${status.text}…`;
}

function appearanceOf(display: ActivityDisplay): ActivityPhaseAppearance {
  if (display.outcome === "failed") return ACTIVITY_PHASE_APPEARANCE.failed;
  if (isHeld(display)) return ACTIVITY_PHASE_APPEARANCE.paused;
  if (display.outcome === "waiting") return ACTIVITY_PHASE_APPEARANCE.waiting_permission;
  if (display.outcome === "done" && display.unconfirmed === true) return ACTIVITY_UNCONFIRMED_APPEARANCE;
  if (display.outcome === "done") return ACTIVITY_PHASE_APPEARANCE.done;
  return display.subjectKind === "run" ? ACTIVITY_PHASE_APPEARANCE.running : ACTIVITY_PHASE_APPEARANCE.building;
}

/** A run Core holds for the person: waiting, in the paused phase. */
function isHeld(display: ActivityDisplay): boolean {
  return display.outcome === "waiting" && display.phase === "paused";
}

/**
 * "Step N of M", read as Core speaks it: `index` is the ordinal a person reads
 * ("step 2" is the second). When a loop takes N past M, or M is not a count,
 * the step is said plainly rather than as a fraction that cannot be true.
 */
function stepText(step: ActivityDisplay["step"]): string {
  if (!step || !Number.isFinite(step.index) || step.index < 1) return "";
  const index = Math.floor(step.index);
  const count = Number.isFinite(step.count) ? Math.floor(step.count) : 0;
  return count >= 1 && index <= count ? `Step ${index} of ${count}` : `Step ${index}`;
}

function bounded(text: string | null): string {
  if (typeof text !== "string") return "";
  const collapsed = text.replace(/\s+/gu, " ").trim();
  return cutAtWord(collapsed, MAX_LINE);
}
