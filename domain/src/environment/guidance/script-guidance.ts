import { WEB_ENVIRONMENT_GUIDANCE_VERSION } from "./instructions";

/** Browser-safe Flow authoring guidance for `[n...]` environment ids and `web-automation.*` actions. */
export interface WebScriptGuidance {
  readonly version: string;
  readonly act?: {
    readonly controlOperations?: readonly string[];
  };
}

export const WEB_ENVIRONMENT_SCRIPT_GUIDANCE: WebScriptGuidance = {
  version: WEB_ENVIRONMENT_GUIDANCE_VERSION,
  act: {
    controlOperations: [
      "Name controls strictly by their shown `[n...]` node ids (for example `target: \"n1\"`); never guess or fabricate an id or fall back to raw selectors.",
      "Choose an option with `web-automation.select` using one of the control's exact listed `options` strings.",
      "Set checkboxes, radios, and switches with `web-automation.check` (`checked: true` or `false`); avoid `web-automation.click` on toggle controls.",
      "Set field values with `web-automation.type` (`submit: true` only when submitting the control's form), empty fields with `web-automation.clear`, and activate controls with `web-automation.click`.",
      "Use `web-automation.read` with `target` to read one control or `fields: [{ name, target?, fallback? }]` to record multiple detail fields into one table row, `web-automation.read_list` (`list: \"n...\"`) to collect all declared columns of a shown list, `web-automation.next_page` to move through paged lists, and `web-automation.back` to go back in browser history.",
      "Declare accurate `consequences` on `web-automation.click`, `web-automation.keypress`, `web-automation.dialog`, and `web-automation.type` with `submit: true` (submitting search or filter controls is read-only and takes `[]`, never `send_or_publish`)."
    ]
  }
};
