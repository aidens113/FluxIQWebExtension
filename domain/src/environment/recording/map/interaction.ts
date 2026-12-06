import type { JsonObject } from "@fluxiq/contracts/core";
import type { EnvironmentNode, EnvironmentRecordingMapper } from "@fluxiq/contracts/environment-nodes";
import { extractRecordedNode, isJsonRecord, readLowerAttr } from "../node";

const SELECT_IGNORED_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
  "PageUp",
  "PageDown"
]);

function resolveScrollDirection(payload: JsonObject | undefined, node: EnvironmentNode | undefined): "up" | "down" | "into_view" | undefined {
  const explicit = payload?.direction;
  if (explicit === "up" || explicit === "down") return explicit;
  if (explicit === "into_view") return node ? "into_view" : undefined;

  const deltaY = payload?.deltaY;
  if (typeof deltaY === "number" && deltaY !== 0) return deltaY < 0 ? "up" : "down";

  const y = payload?.y;
  const previousY = payload?.previousY;
  if (typeof y === "number" && typeof previousY === "number" && y !== previousY) {
    return y < previousY ? "up" : "down";
  }
  if (typeof y === "number" && y > 0) return "down";
  return undefined;
}

/** Maps `web.element.clicked` to `click`. */
export const mapClickedEvent: EnvironmentRecordingMapper = (event) => {
  const node = extractRecordedNode(event.target);
  return node ? { action: "click", params: { target: node } } : null;
};

/** Maps `web.keyboard.pressed` to `keypress`, ignoring `<select>` navigation/typeahead keys. */
export const mapKeypressEvent: EnvironmentRecordingMapper = (event) => {
  const payload = isJsonRecord(event.payload) ? event.payload : undefined;
  const key = typeof payload?.key === "string" ? payload.key : "";
  if (key === "") return null;

  const node = extractRecordedNode(event.target);
  if (node) {
    const tag = readLowerAttr(node, "tag");
    const kind = readLowerAttr(node, "kind");
    if ((tag === "select" || kind === "select") && (SELECT_IGNORED_KEYS.has(key) || key.length === 1)) {
      return null;
    }
  }

  return {
    action: "keypress",
    params: node ? { key, target: node } : { key }
  };
};

/** Maps `web.scroll.changed` to `scroll`. */
export const mapScrollEvent: EnvironmentRecordingMapper = (event) => {
  const payload = isJsonRecord(event.payload) ? event.payload : undefined;
  const node = extractRecordedNode(event.target);
  const direction = resolveScrollDirection(payload, node);
  if (!direction) return null;
  return {
    action: "scroll",
    params: node ? { direction, target: node } : { direction }
  };
};

/** Maps `web.data.extraction_defined` to `read_list`. */
export const mapExtractionEvent: EnvironmentRecordingMapper = (event) => {
  const payload = isJsonRecord(event.payload) ? event.payload : undefined;
  const payloadList = payload && isJsonRecord(payload.list) ? payload.list : undefined;
  const list = extractRecordedNode(event.target) ?? extractRecordedNode(payloadList);
  return list ? { action: "read_list", params: { list } } : null;
};
