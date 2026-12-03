import type { ActivityDisplay, ClientGatewayActivity } from "fluxiq/ui";
import type { ActivityStoryPart } from "./story-part.js";

/** How the on-page overlay shows: a full status card, a small pill, or nothing. */
export type ActivityOverlayPreference = "expanded" | "collapsed" | "hidden";

/** The most events the background keeps in `recent`, whatever they are. */
export const ACTIVITY_RECENT_LIMIT = 60;

/**
 * What the background knows about FluxIQ's live activity. `current` is the
 * latest event of the most recent unit of work, or null when nothing has
 * been reported since the worker started. `recent` holds the last
 * `ACTIVITY_RECENT_LIMIT` events of every kind, oldest first. `story` is what
 * the background tells of the work's whole story -- each decision with its
 * reason, each check and repair, each action's outcome, each run step -- so the
 * chat can show a whole build, not only its last 60 events (`UnitHistory`, from
 * `fluxiq/ui`, which trims nothing by count). A state never carries the whole of
 * it: a read answers its start, and every push after that only what is new.
 */
export type ExtensionActivityState = {
  current: ClientGatewayActivity | null;
  /** The paced status the overlay and the chat header show; null before the first event. */
  display: ActivityDisplay | null;
  recent: ClientGatewayActivity[];
  /** A part of the story, on a read and on a push. */
  story?: ActivityStoryPart;
  /** The story as a panel holds it, put together from the parts; the background sends none. */
  history?: ClientGatewayActivity[];
  overlay: ActivityOverlayPreference;
  /** Whether the connected Core advertised the stream (a session is ready). */
  live: boolean;
};

/** Background -> content script, top frame only. */
export type ActivityContentMessage = {
  type: "fluxiq.activity.overlay";
  activity: ClientGatewayActivity | null;
  /** What the overlay draws. */
  display: ActivityDisplay | null;
  overlay: ActivityOverlayPreference;
  topFrameOnly: true;
};
