// Whether an element can actually be acted on right now, and where to hit it.
//
// The gate is visible (a non-zero box, not hidden, not inert), enabled (no
// `disabled` and no `aria-disabled`), and reachable: after scrolling the
// element into view, a point inside it -- its centre, or failing that another
// point of its visible box -- must land on the element itself or one of its
// descendants rather than on an overlay. A refusal names which of
// the three failed, so the result can report a closed code instead of a
// generic failure: `hidden` is TARGET_NOT_SHOWN, Core's `target_not_found`, and
// `disabled` and `covered` are TARGET_NOT_ACTIONABLE (`results.ts`). A `covered` refusal also says what layer the
// hit landed in and which controls that layer offers, so whoever reads it
// knows what has to be answered first.
//
// The checks run in that order because it is the order in which a reason stops
// being knowable: an element with no box has no point to hit-test, and a
// disabled one is refused whether or not something covers it. Reporting the
// first reason found therefore always reports the most fundamental one.
//
// **The centre first, then the rest of the target.** The centre of the
// target's visible part is tried first, and when it lands on the target that is
// where the action goes, as it always has. When it does not, the probe pattern
// the interference scan lays over the viewport (`interference/probe-points.ts`)
// is laid over the target's visible box instead, and the first point that lands
// on the target is where the action goes: the report carries that point, and
// every verb dispatches at the report's point. Live (t707 round 3, D2), a cart's
// "Save for later" link in a 543 px tab was refused eight trials running
// because the line's static price paragraph had an oversized box over the
// link's centre; it drew nothing there, and 27 of 63 points on the link hit the
// link, so a person's click on its words worked. Only when no probed point
// reaches the target is it refused as `covered`, and the refusal still names
// what lies over its centre, the point the recovery reads the covering layer at.
//
// **Then the control the target is part of.** When no point reaches the target,
// a point whose hit lies inside the link or button the target sits in, and in
// no other control nested there, is a press on that same control, and is where
// the action goes (`pressed-control/same-control-hit.ts`, t756). A photo grid's
// cell draws its like and comment counts as a transparent `inset: 0` layer over
// the picture inside the cell's link: live (`run-mvdi88yz-e444d594`) every press
// on the picture was refused as covered by that layer, while a person's click
// there opens the post. A layer outside the target's control -- a dialog, a
// scrim, another card -- is still a cover.
//
// **Not past a layer.** None of that applies when the hit over the centre is a
// dialog or a fixed layer with its own way out (`interference/overlays.ts`):
// that is a cover to close, not a box that draws nothing (t759).
//
// The scroll happens here rather than in the caller so that the hit test is
// taken against exactly the geometry the action will use. A caller that scrolls
// separately and then hit-tests is one layout change away from clicking a point
// it never tested.
//
// `hidden` covers three situations a caller cannot distinguish and does not
// need to: the element is not rendered, it has no box, or no part of it is
// inside the viewport even after scrolling. In all three there is no point on
// screen that belongs to it.
//
// **Aimed near the centre, at a humanness above 0** (`aimWithinTarget`). A
// command run above humanness 0 presses near the centre rather than on it
// (`humanness/`). Only a target the gate accepted at its centre is re-aimed: a
// probed point or a press through the same control was the one place found to
// reach it, and stays. The drawn point must lie inside the target's visible
// box, land on the target or inside it under the same hit test the gate uses,
// and belong to the same control as the centre's hit -- so a nested button,
// link or label is never pressed in the target's place. Any point that fails
// one of these leaves the gate's own point, the centre, in use. At humanness 0
// nothing here is called.

import { describeElementAsEnvironmentNode } from "../environment-view";
import { deepElementFromPoint } from "../selector";
import { composedClosest, composedContains } from "../shadow-dom";
import { coveringLayerSentence, overlaysAt, probePoints } from "./interference";
import { PRESSABLE_HOST, sameControlHit } from "./pressed-control";
import { scrollElementIntoView } from "./scroll-element-into-view";

export type ActionabilityRejectionCode = "disabled" | "hidden" | "covered";

export type ActionabilityReport =
  | { actionable: true; point: { x: number; y: number }; detail: string }
  | { actionable: false; code: ActionabilityRejectionCode; detail: string; point?: { x: number; y: number } | undefined };

type Point = { x: number; y: number };
/** A box in viewport coordinates. */
type Area = { left: number; top: number; right: number; bottom: number };

/** What a press goes to when it lands somewhere: the control around the hit, a label being one, for `aimWithinTarget`. */
const AIMED_CONTROL = `${PRESSABLE_HOST}, label`;

/** How close two points are to be the same point, in pixels. */
const SAME_POINT_PX = 0.5;

export function checkActionability(element: Element): ActionabilityReport {
  if (!element.isConnected) return reject("hidden", "the element is not in the document");
  const view = element.ownerDocument.defaultView;
  if (!view) return reject("hidden", "the element's document is not displayed");

  const hidden = hiddenReason(element, view);
  if (hidden) return reject("hidden", hidden);

  const disabled = disabledReason(element);
  if (disabled) return reject("disabled", disabled);

  scrollElementIntoView(element);

  const area = visibleArea(element, view);
  if (!area) return reject("hidden", "no part of the element is inside the viewport, even after scrolling");

  const centre = centreOf(area);
  const hit = hitAt(element, centre);
  if (hit && composedContains(element, hit)) return { actionable: true, point: centre, detail: landedOn(element, hit, centre) };

  // A dialog, or a fixed layer with its own way out, over the target's centre is
  // a cover however much of the target sticks out beside it: bigbox's support
  // card leaves a two-pixel strip of the pinned Add to cart, and a press on
  // that strip is not what a person does. It is refused as covered, for the
  // recovery to close, rather than pressed past (t759; t476).
  const layer = hit ? coveringLayerSentence(element, centre) : undefined;
  const layered = layer !== undefined && layerWithWayOut(element, centre);
  const elsewhere = layered ? undefined : pointReachingTarget(element, area, centre);
  if (elsewhere) {
    const underCentre = hit ? elementLabel(hit) : "nothing painted";
    const detail = `${landedOn(element, elsewhere.hit, elsewhere.point)}; its centre ${describePoint(centre)} landed on ${underCentre}`;
    return { actionable: true, point: elsewhere.point, detail };
  }

  const through = layered ? undefined : pointReachingSameControl(element, area, centre, hit);
  if (through) {
    const detail = `the point ${describePoint(through.point)} landed on ${elementLabel(through.hit)}, part of ${elementLabel(through.control)}, the control the target is in, so a press there reaches the same control`;
    return { actionable: true, point: through.point, detail };
  }

  if (!hit) return reject("covered", `nothing is painted at ${describePoint(centre)}`, centre);
  // What covers the target, said so the reader can deal with it: the layer the
  // hit landed in, its ref, and the controls on it (`interference/covering-layer.ts`).
  const hitRef = elementRefIfDescribable(hit);
  const covered = `the point ${describePoint(centre)} landed on ${elementLabel(hit)}${hitRef ? ` (ref ${hitRef})` : ""}, which covers the target`;
  return reject("covered", layer ? `${covered}; ${layer}` : covered, centre);
}

function elementRefIfDescribable(element: Element): string | undefined {
  const doc = (element as { ownerDocument?: { querySelectorAll?: unknown; body?: unknown } }).ownerDocument;
  if (
    typeof (element as { getAttributeNames?: unknown }).getAttributeNames !== "function"
    || typeof (element as { children?: unknown }).children !== "object"
    || typeof doc?.querySelectorAll !== "function"
    || doc.body == null
  ) {
    return undefined;
  }
  return describeElementAsEnvironmentNode(element).ref;
}

/**
 * The report for a press aimed at `draw`'s point instead of the centre (header,
 * "Aimed near the centre"), or `undefined` -- the caller keeps `report` -- when
 * the gate did not accept the centre, or the drawn point lies outside the
 * visible box, misses the target, or reaches a different control than the
 * centre does. `report` is the gate's answer for `element`, taken just before.
 */
export function aimWithinTarget(
  element: Element,
  report: Extract<ActionabilityReport, { actionable: true }>,
  draw: (area: Area, centre: Point) => Point
): Extract<ActionabilityReport, { actionable: true }> | undefined {
  const view = element.ownerDocument.defaultView;
  const area = view ? visibleArea(element, view) : undefined;
  if (!area) return undefined;
  const centre = centreOf(area);
  if (!samePoint(report.point, centre)) return undefined;
  const centreHit = hitAt(element, centre);
  if (!centreHit || !composedContains(element, centreHit)) return undefined;
  const point = draw(area, centre);
  if (!insideArea(point, area)) return undefined;
  const hit = hitAt(element, point);
  if (!hit || !composedContains(element, hit)) return undefined;
  if (composedClosest(hit, AIMED_CONTROL) !== composedClosest(centreHit, AIMED_CONTROL)) return undefined;
  return { actionable: true, point, detail: landedOn(element, hit, point) };
}

function samePoint(a: Point, b: Point): boolean {
  return Math.abs(a.x - b.x) < SAME_POINT_PX && Math.abs(a.y - b.y) < SAME_POINT_PX;
}

/** Strictly inside the box, so a point on its very edge, which the hit test may give to a neighbour, is never used. */
function insideArea(point: Point, area: Area): boolean {
  return point.x > area.left && point.x < area.right && point.y > area.top && point.y < area.bottom;
}

/** Whether what covers the centre is a dialog or a fixed layer with its own way out (`interference/overlays.ts`). */
function layerWithWayOut(element: Element, centre: Point): boolean {
  try {
    return overlaysAt(centre, element).length > 0;
  } catch {
    return false;
  }
}

/**
 * What is painted at the point. The hit test descends through open shadow
 * roots, so a control inside a widget is tested against what is painted inside
 * that widget rather than against its host, and a covering layer in one is
 * named by its own content.
 */
function hitAt(element: Element, point: Point): Element | undefined {
  return deepElementFromPoint(point.x, point.y, element.ownerDocument) ?? undefined;
}

/** The words for a point that landed on the target or inside it. */
function landedOn(element: Element, hit: Element, point: Point): string {
  if (hit === element) return `the point ${describePoint(point)} landed on the target`;
  return `the point ${describePoint(point)} landed on ${elementLabel(hit)}, inside the target`;
}

/**
 * The first point of the probe pattern, laid over the target's visible box,
 * that lands on the target or inside it. The centre was already tried, so it is
 * skipped. At most eleven more hit tests, and only for a target whose centre
 * missed it.
 */
function pointReachingTarget(element: Element, area: Area, centre: Point): { point: Point; hit: Element } | undefined {
  const width = area.right - area.left;
  const height = area.bottom - area.top;
  for (const offset of probePoints(width, height)) {
    const point = { x: area.left + offset.x, y: area.top + offset.y };
    const atCentre = Math.abs(point.x - centre.x) < 1 && Math.abs(point.y - centre.y) < 1;
    if (atCentre) continue;
    const hit = hitAt(element, point);
    if (hit && composedContains(element, hit)) return { point, hit };
  }
  return undefined;
}

/**
 * Where a press reaches the control the target is part of when no point
 * reaches the target itself (`pressed-control/same-control-hit.ts`): the
 * centre when its hit qualifies, else the first probed point whose hit does.
 * Asked only after every point on the target missed, so a target that can be
 * hit directly is always pressed on itself.
 */
function pointReachingSameControl(element: Element, area: Area, centre: Point, centreHit: Element | undefined): { point: Point; hit: Element; control: Element } | undefined {
  const atCentre = centreHit ? sameControlHit(element, centreHit) : undefined;
  if (centreHit && atCentre) return { point: centre, hit: centreHit, control: atCentre };
  const width = area.right - area.left;
  const height = area.bottom - area.top;
  for (const offset of probePoints(width, height)) {
    const point = { x: area.left + offset.x, y: area.top + offset.y };
    if (Math.abs(point.x - centre.x) < 1 && Math.abs(point.y - centre.y) < 1) continue;
    const hit = hitAt(element, point);
    const control = hit ? sameControlHit(element, hit) : undefined;
    if (hit && control) return { point, hit, control };
  }
  return undefined;
}

function reject(code: ActionabilityRejectionCode, detail: string, point?: Point): ActionabilityReport {
  return { actionable: false, code, detail, ...(point ? { point } : {}) };
}

/**
 * Why the element cannot be seen, if it cannot. The specific reasons are tried
 * before `checkVisibility` so the refusal says which property hid it; the
 * browser's own check is the backstop, because it also accounts for ancestors
 * and for `content-visibility`, which no single computed style reveals.
 */
function hiddenReason(element: Element, view: Window): string | undefined {
  // Inertness reaches into a shadow root from its host, so it is asked across the boundary.
  if (composedClosest(element, "[inert]")) return "the element is inert";
  const style = view.getComputedStyle(element);
  if (style.display === "none") return "the element's display is none";
  if (style.visibility !== "visible") return `the element's visibility is ${style.visibility}`;
  if (style.opacity === "0") return "the element's opacity is 0";
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return "the element has a zero-size box";
  // Not every engine implements checkVisibility, so it is read defensively
  // rather than through the DOM lib's type.
  const checkable = element as unknown as { checkVisibility?: (options?: Record<string, boolean>) => boolean };
  if (typeof checkable.checkVisibility === "function") {
    const visible = checkable.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, contentVisibilityAuto: true });
    if (!visible) return "the element is not rendered";
  }
  return undefined;
}

/**
 * Why the element will not accept the action, if it will not. `:disabled`
 * carries the whole HTML rule, a disabled `<fieldset>`'s descendants included;
 * `aria-disabled` is checked on ancestors too, because a composite widget marks
 * itself disabled while the press lands on a child.
 */
function disabledReason(element: Element): string | undefined {
  if (element.matches(":disabled")) return "the element is disabled";
  const ariaDisabled = element.closest('[aria-disabled="true"]');
  if (ariaDisabled === element) return "the element is aria-disabled";
  if (ariaDisabled) return `${elementLabel(ariaDisabled)}, an ancestor of the element, is aria-disabled`;
  if (element.hasAttribute("disabled")) return "the element has a disabled attribute";
  return undefined;
}

/**
 * The part of the element that is inside the viewport. Clamping matters for an
 * element taller or wider than the screen: its true centre can be off-screen,
 * where `elementFromPoint` answers nothing at all.
 */
function visibleArea(element: Element, view: Window): Area | undefined {
  const rect = element.getBoundingClientRect();
  const left = Math.max(rect.left, 0);
  const top = Math.max(rect.top, 0);
  const right = Math.min(rect.right, view.innerWidth);
  const bottom = Math.min(rect.bottom, view.innerHeight);
  if (right <= left || bottom <= top) return undefined;
  return { left, top, right, bottom };
}

function centreOf(area: Area): Point {
  return { x: (area.left + area.right) / 2, y: (area.top + area.bottom) / 2 };
}

/** A short, stable name for an element in a refusal: enough to find it on the page, bounded in length. */
function elementLabel(element: Element): string {
  const tag = element.tagName.toLowerCase();
  const testId = element.getAttribute("data-testid");
  if (testId) return `${tag}[data-testid="${testId}"]`;
  if (element.id) return `${tag}#${element.id}`;
  const className = typeof element.className === "string" ? element.className.trim().split(/\s+/u)[0] : undefined;
  return className ? `${tag}.${className}` : tag;
}

function describePoint(point: Point): string {
  return `${Math.round(point.x)},${Math.round(point.y)}`;
}
