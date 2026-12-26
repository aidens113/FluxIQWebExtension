import type { ConnectionRule } from "@fluxiq/contracts/connections";
import { WEB_L2_COMPOUND_WIDGET_RULES } from "./compound-widget-rules";
import { WEB_L2_FACT_RULES } from "./fact-rules";
import { WEB_L2_METHOD_RULES } from "./method-rules";
import { WEB_L2_SEARCH_TRANSITION_RULES } from "./search-transition-rules";
import { WEB_L2_TRANSITION_RULES } from "./transition-rules";

export { WEB_L2_COMPOUND_WIDGET_RULES } from "./compound-widget-rules";

/**
 * Generalized, site-agnostic L2 web rules strictly restricted to exposed (`showToModel: true`)
 * `webEnvironment` attributes and real `webEnvironment` actions.
 */
export const WEB_L2_RULES: readonly ConnectionRule[] = [
  ...WEB_L2_FACT_RULES,
  ...WEB_L2_TRANSITION_RULES,
  ...WEB_L2_SEARCH_TRANSITION_RULES,
  ...WEB_L2_METHOD_RULES,
  ...WEB_L2_COMPOUND_WIDGET_RULES
];
