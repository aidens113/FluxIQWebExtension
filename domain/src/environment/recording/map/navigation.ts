import type { EnvironmentRecordingMapper } from "@fluxiq/contracts/environment-nodes";
import { isJsonRecord } from "../node";

const TAB_OPERATIONS = new Map<string, "open" | "switch" | "close">([
  ["open", "open"],
  ["opened", "open"],
  ["switch", "switch"],
  ["activated", "switch"],
  ["close", "close"],
  ["closed", "close"]
]);

/** Maps `web.page.navigated` to `navigate`, ignoring empty or blank URLs. */
export const mapNavigatedEvent: EnvironmentRecordingMapper = (event) => {
  const payload = isJsonRecord(event.payload) ? event.payload : undefined;
  const target = isJsonRecord(event.target) ? event.target : undefined;
  const rawUrl = typeof payload?.url === "string" ? payload.url : typeof target?.url === "string" ? target.url : "";
  const url = rawUrl.trim();
  if (url === "" || url.toLowerCase() === "about:blank") return null;
  const newTab = payload?.newTab === true || payload?.new_tab === true;
  return {
    action: "navigate",
    params: newTab ? { url, new_tab: true } : { url }
  };
};

/** Maps `web.tab.state_changed` to `tab`. */
export const mapTabEvent: EnvironmentRecordingMapper = (event) => {
  const payload = isJsonRecord(event.payload) ? event.payload : undefined;
  const target = isJsonRecord(event.target) ? event.target : undefined;
  const rawOperation =
    typeof payload?.operation === "string"
      ? payload.operation
      : typeof payload?.action === "string"
        ? payload.action
        : "";
  const operation = TAB_OPERATIONS.get(rawOperation.trim().toLowerCase());
  if (!operation) return null;
  const rawUrl = typeof payload?.url === "string" ? payload.url : typeof target?.url === "string" ? target.url : "";
  const url = rawUrl.trim();
  return {
    action: "tab",
    params: url !== "" ? { operation, url } : { operation }
  };
};
