// What a person is told the recovery loop is waiting before it tries again for
// (t1099, `client.action_progress` `retrying`): the absorbed fault in Core's
// closed words. A target the page has not drawn, or cannot tell apart, is
// missing; a layer over it is in the way; a control the page has disabled is
// disabled; and every other absorbed fault is a blip of the page changing under
// the attempt, which is what such a fault is.

import type { ClientGatewayActionProgressReason } from "@fluxiq/contracts/client-gateway";
import { faultNeedsInterference, type RecoveryFault } from "./fault";

export function retryReasonFor(fault: RecoveryFault): ClientGatewayActionProgressReason {
  if (fault === "target_absent" || fault === "target_ambiguous") return "target_missing";
  if (fault === "disabled_target") return "control_disabled";
  if (faultNeedsInterference(fault)) return "in_the_way";
  return "page_changed";
}
