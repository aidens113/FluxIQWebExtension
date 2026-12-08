// The code of a refusal: `{ ok: false, code }`. A refusal never throws and never says more.

export type AddOnErrorCode =
  | "sender_not_allowed"
  | "invalid_message"
  | "unknown_type"
  | "api_version_unsupported"
  | "consent_required"
  | "revoked"
  | "capability_not_granted"
  | "unknown_offer"
  | "resolved_not_allowed"
  | "invalid_decision"
  | "not_control_page";
