/** What this domain classifies a retained control as, for its own ambiguity guards. Never sent to Core. */
export type WebPlanControlIntent =
  | Readonly<{ intent: "accept"; responseOnly?: true }>
  | Readonly<{ intent: "dismiss" | "neutral" | "navigate" }>;
