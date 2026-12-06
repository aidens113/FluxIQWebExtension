import { offlineReadEligible } from "./offline-read.js";

/** Whether an action only observes the page (eligible for snapshot reevaluation). */
export function isObservingAction(actionType: string): boolean {
  return offlineReadEligible(actionType, ["parameters"]);
}
