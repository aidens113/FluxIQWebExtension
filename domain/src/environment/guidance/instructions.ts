import type { EnvironmentActions, EnvironmentDefinition } from "@fluxiq/contracts/environment-nodes";

export const WEB_ENVIRONMENT_GUIDANCE_VERSION = "2026-12-05";

const SYSTEM_INSTRUCTIONS_TEXT = [
  "A page is shown as nested lines, one per control, each starting with [id] such as [n12]; pass \"n12\" without brackets.",
  "Use web-automation.read (target, or multi-field fields), web-automation.read_list for lists, next_page for pages, and back or navigate for visited URLs.",
  "Check attributes first: skip disabled, unavailable, or readonly controls when active ones exist. For web-automation.select use an exact listed option. For checkboxes, radios, or switches use web-automation.check.",
  "Declare consequences on web-automation.click, web-automation.keypress, web-automation.dialog, and web-automation.type when submit is true. Submitting a search or filter control (such as field[search] or searchbox) is read-only: use consequences: [], never send_or_publish.",
  "When coveredBy [n...] is shown, dismiss the covering layer first. Prefer dismiss choices on consent overlays over offers. If a human or anti-bot gate appears, stop and report it rather than trying to bypass it."
].join("\n\n");

export const WEB_ENVIRONMENT_SYSTEM_INSTRUCTIONS = {
  version: WEB_ENVIRONMENT_GUIDANCE_VERSION,
  text: SYSTEM_INSTRUCTIONS_TEXT
} as const;

export const WEB_ENVIRONMENT_GUIDANCE: EnvironmentDefinition<EnvironmentActions>["guidance"] = {
  instructions: SYSTEM_INSTRUCTIONS_TEXT,
  examples: [
    "Read: \"web-automation.read\" { target: \"n1\" } or { fields: [{ name: \"title\", target: \"n1\" }, { name: \"note\", fallback: \"n/a\" }] }, then \"web-automation.back\" {}.",
    "List & page: \"web-automation.read_list\" { list: \"n2\" }, then \"web-automation.next_page\" { list: \"n2\", control: \"n3\" }.",
    "Clear coveredBy [n4]: click layer dismiss [n5] via \"web-automation.click\" { target: \"n5\" } before acting underneath."
  ]
};
