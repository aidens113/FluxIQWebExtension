import type { ChatDownload, ChatTransport } from "@fluxiq/ui-components";
import type { ExtensionStatus } from "../../../shared/protocol";
import type { PanelStore } from "../../state";
import { downloadFile } from "../../automations";
import { listenToRuntime } from "../feed";
import { activityPort, changesPort, conversationPort, fluxNodesPort, modelKeysPort, modelsPort, subscribeModelAccess, recordingsPort, resultsPort, runsPort, taskSettingsPort, type RuntimeListen } from "./ports";

/**
 * The chat's transport over the extension's background: each port sends the
 * message the panel always sent and flattens the reply. Work is FluxNode runs:
 * `fluxNodes` is the chat wrapper's port over the SDK client, which the background holds
 * with the paired-client credential (the panel never holds the token), and the chat follows
 * every run a turn starts through it. Pushes come from the
 * runtime's broadcast; `listen` is the test seam for it, and `download` the one
 * for saving a file. `status` is the panel's latest status, which carries the
 * person's starting humanness; with it, each task's answer card offers its own
 * humanness (`taskSettings`), and without it the card offers none.
 */
export function createExtensionChatTransport(
  request: PanelStore["request"],
  listen: RuntimeListen = listenToRuntime,
  download: ChatDownload = downloadFile,
  status?: () => ExtensionStatus | undefined
): ChatTransport {
  const fluxNodes = fluxNodesPort(request);
  return {
    fluxNodes,
    conversation: conversationPort(request),
    activity: activityPort(request, listen),
    changes: changesPort(listen),
    runs: runsPort(request),
    recordings: recordingsPort(request),
    models: modelsPort(request),
    modelKeys: modelKeysPort(request, undefined, (listener) => subscribeModelAccess(listen, listener)),
    results: resultsPort(request, download, fluxNodes),
    ...(status === undefined ? {} : { taskSettings: taskSettingsPort(request) })
  };
}
