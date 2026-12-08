import type { NeedKind } from "./kind";

/**
 * What an add-on is told of a need, and nothing more: the kind, where the run is (a place name, never
 * its content), the step's label and the automation tab's id. Never page text, tokens, records or settings.
 */
export type AddOnNeed = {
  needId: string;
  kind: NeedKind;
  where: string | null;
  stepLabel: string | null;
  tabId: number | null;
};
