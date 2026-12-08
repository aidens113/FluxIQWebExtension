import type { NeedDeclineReason } from "./decline-reason";

export const NEED_DECLINE_REASONS: readonly NeedDeclineReason[] = [
  "not_for_me",
  "unavailable",
  "error",
  "deadline",
  "refused_by_guard",
  "lost_reply",
  "answered_elsewhere",
  "cancelled",
  "relayed"
];
