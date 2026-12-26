import { environmentNodeId, z } from "@fluxiq/contracts/environment-nodes";
import type { WebEnvironmentActionName } from "./action-names";

const onControl = { target: environmentNodeId() };

/**
 * What a client can do on a page. A node-id parameter takes the id the page view
 * shows, and Core runs the action only on a node that lists it.
 *
 * `read_list` takes the list alone and answers every item's whole content: a
 * column is chosen from the data afterwards, not asked of the page (user,
 * 2026-11-28). Choosing a column by a node inside an item needs node ids below
 * the top level of the parameters (G5, t1134 r2-b).
 */
export const webEnvironmentActions = {
  click: {
    description: "Press a control, as a person clicks it.",
    params: z.object(onControl),
    consequences: "declared"
  },
  hover: { description: "Point at a control without pressing it, showing what opens on hover.", params: z.object(onControl), explorable: true },
  type: {
    description: "Enter text into a field, replacing whatever it holds. With submit true it submits the field's form, as pressing Enter does; submitting a search or filter field is read-only and takes consequences: [], not send_or_publish.",
    params: z.object({ ...onControl, text: z.string(), submit: z.boolean().optional() }),
    consequences: { declaredWhen: "submit" }
  },
  clear: { description: "Empty a field.", params: z.object(onControl) },
  select: { description: "Choose an option of a select by the words shown for it.", params: z.object({ ...onControl, option: z.string() }) },
  check: {
    description: "Set a checkbox, a radio or a switch to the state asked for, pressing it only when its state differs.",
    params: z.object({ ...onControl, checked: z.boolean() })
  },
  upload: {
    description: "Set the files of a file field.",
    params: z.object({ ...onControl, files: z.array(z.object({ name: z.string(), mimeType: z.string(), contentBase64: z.string() })) })
  },
  keypress: {
    description: "Press a key, on a control or on whatever has the focus.",
    params: z.object({
      key: z.string(),
      target: environmentNodeId().optional(),
      modifiers: z.object({
        alt: z.boolean().optional(),
        ctrl: z.boolean().optional(),
        meta: z.boolean().optional(),
        shift: z.boolean().optional()
      }).optional()
    }),
    consequences: "declared"
  },
  scroll: {
    description: "Scroll the page or a part of it one screen, or bring a control into view.",
    params: z.object({ direction: z.enum(["up", "down", "into_view"]), target: environmentNodeId().optional() }),
    explorable: true
  },
  read: {
    description:
      "Read what one control holds (`target`), or extract multiple shown fields into one table row (`fields: [{ name, target?, fallback? }]`).",
    params: z.object({
      target: environmentNodeId().optional(),
      fields: z.array(
        z.object({
          name: z.string(),
          target: environmentNodeId().optional(),
          fallback: z.string().optional()
        })
      ).optional()
    }),
    returns: "data",
    offeredOn: "shown",
    reads: ["text", "value", "link"],
    explorable: true
  },
  // Only detected list nodes offer read_list (via node.actions), not every visible node;
  // it reads each item's columns rather than reading the list node's own identity attributes.
  read_list: { description: "Read every item of a list on this page, each with its whole content.", params: z.object({ list: environmentNodeId() }), returns: "data", explorable: true },
  next_page: {
    description: "Show a list's next page, by its own Next control when that is named.",
    params: z.object({ list: environmentNodeId(), control: environmentNodeId().optional() })
  },
  navigate: { description: "Go to a web address.", params: z.object({ url: z.string(), new_tab: z.boolean().optional() }) },
  back: { description: "Go back to the previous page in browser history.", params: z.object({}) },
  tab: {
    description: "Open, switch to or close a browser tab. A switch names the tab by its address's path.",
    params: z.object({ operation: z.enum(["open", "switch", "close"]), url: z.string().optional() })
  },
  dialog: {
    description: "Answer the next browser alert, confirm or prompt.",
    params: z.object({ answer: z.enum(["accept", "dismiss"]), text: z.string().optional() }),
    consequences: "declared"
  },
  download: { description: "Press a control that saves a file, and wait for the file.", params: z.object(onControl) },
  wait_for_text: { description: "Wait until the page shows a text.", params: z.object({ text: z.string() }), explorable: true }
} as const;

type AssertExactActionNames = keyof typeof webEnvironmentActions extends WebEnvironmentActionName
  ? (WebEnvironmentActionName extends keyof typeof webEnvironmentActions ? true : never)
  : never;
const _assertExactActionNames: AssertExactActionNames = true;
void _assertExactActionNames;
