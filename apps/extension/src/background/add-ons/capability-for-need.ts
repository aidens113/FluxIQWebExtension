import type { AddOnCapability } from "./capability";
import type { NeedKind } from "./need/index";

const CAPABILITY_BY_KIND: Record<NeedKind, AddOnCapability> = {
  person_check: "needs.person_check",
  sign_in: "needs.sign_in",
  permission: "needs.permission_notify"
};

/** The capability an add-on must hold to be offered, or to report on, a need of this kind. */
export function capabilityForNeed(kind: NeedKind): AddOnCapability {
  return CAPABILITY_BY_KIND[kind];
}
