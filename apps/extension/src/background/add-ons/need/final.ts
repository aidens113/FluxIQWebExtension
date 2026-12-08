import type { NeedDeclineReason } from "./decline-reason";

/** What an offer came to. `resolved` never answers a permission question. */
export type NeedFinal = { outcome: "resolved" } | { outcome: "declined"; reason: NeedDeclineReason };
