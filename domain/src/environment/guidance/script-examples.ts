import { WEB_ENVIRONMENT_GUIDANCE_VERSION } from "./instructions";

/** Browser-safe abstract Flow script examples rewritten for `[n...]` ids and `web-automation.*` actions. */
export interface WebScriptExamples {
  readonly version: string;
  readonly format?: readonly string[];
  readonly act?: readonly string[];
  readonly loop?: readonly string[];
  readonly state?: readonly string[];
}

export const WEB_ENVIRONMENT_SCRIPT_EXAMPLES: WebScriptExamples = {
  version: WEB_ENVIRONMENT_GUIDANCE_VERSION,
  format: [
    "// Minimal linear script referencing shown [n...] ids via web-automation.* nodes:",
    "defineFlow({",
    "  flowId: \"example_sequence\",",
    "  name: \"Example Sequence\",",
    "  nodes: [",
    "    { nodeId: \"open_view\", nodeType: \"web-automation.navigate\", parameters: { url: \"https://example.test/start\" } },",
    "    { nodeId: \"activate_control\", nodeType: \"web-automation.click\", parameters: { target: \"n1\" } }",
    "  ],",
    "  edges: [{ fromNodeId: \"open_view\", toNodeId: \"activate_control\" }]",
    "});"
  ],
  act: [
    "// Selecting an exact listed option and setting a toggle before reading output:",
    "{ nodeId: \"choose_option\", nodeType: \"web-automation.select\", parameters: { target: \"n2\", option: \"Option A\" } }",
    "{ nodeId: \"set_toggle\", nodeType: \"web-automation.check\", parameters: { target: \"n3\", checked: true } }",
    "{ nodeId: \"fill_field\", nodeType: \"web-automation.type\", parameters: { target: \"n4\", text: \"sample text\", submit: false } }",
    "{ nodeId: \"read_field\", nodeType: \"web-automation.read\", parameters: { target: \"n5\" } }"
  ],
  loop: [
    "// Reading a list and paging forward with web-automation.read_list + web-automation.next_page:",
    "{ nodeId: \"collect_rows\", nodeType: \"web-automation.read_list\", parameters: { list: \"n6\" } }",
    "{ nodeId: \"advance_page\", nodeType: \"web-automation.next_page\", parameters: { list: \"n6\", control: \"n7\" } }",
    "{ nodeId: \"repeat_items\", nodeType: \"builtin.forEach\", parameters: { items: { $state: { path: \"collect_rows.rows\" } } } }"
  ],
  state: [
    "// Passing saved control output into a subsequent web-automation.type parameter:",
    "{ nodeId: \"read_source\", nodeType: \"web-automation.read\", parameters: { target: \"n8\" } }",
    "{ nodeId: \"write_target\", nodeType: \"web-automation.type\", parameters: { target: \"n9\", text: { $state: { path: \"read_source.value\" } } } }"
  ]
};
