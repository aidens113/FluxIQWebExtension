// Why an add-on's turn ended without getting past a need. Mirrors Core's `NeedDeclineReason`.

export type NeedDeclineReason =
  | "not_for_me"
  | "unavailable"
  | "error"
  | "deadline"
  | "refused_by_guard"
  | "lost_reply"
  | "answered_elsewhere"
  | "cancelled"
  | "relayed";
