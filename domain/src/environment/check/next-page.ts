import type { EnvironmentActionCall, EnvironmentNode, EnvironmentView } from "@fluxiq/contracts/environment-nodes";
import { visitEnvironmentNodes } from "./find-nodes";

function findNode(view: EnvironmentView, ref: string): EnvironmentNode | undefined {
  let found: EnvironmentNode | undefined;
  visitEnvironmentNodes(view, (node) => {
    if (node.ref === ref) {
      found = node;
      return true;
    }
    return false;
  });
  return found;
}

/** Refuses `next_page` immediately when the target control is disabled, `list` is not an extractable list, or a settled list offers no pagination. */
export function checkNextPageAction(call: EnvironmentActionCall, view: EnvironmentView): true | string {
  if (call.nodes.control?.disabled === true) {
    return "That pagination control is disabled; the list has no next page.";
  }
  if (typeof call.params.list === "string") {
    const listNode = findNode(view, call.params.list);
    if (listNode && Array.isArray(listNode.actions) && !listNode.actions.includes("read_list")) {
      return "The `list` target must be an extractable list node, not a pagination link or button.";
    }
    if (view.settled === true && call.params.control === undefined && listNode && Array.isArray(listNode.actions) && !listNode.actions.includes("next_page")) {
      return "This list has no enabled pagination control on the current settled page.";
    }
  }
  return true;
}
