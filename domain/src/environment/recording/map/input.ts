import type { JsonObject } from "@fluxiq/contracts/core";
import type { EnvironmentNode, EnvironmentRecordingMapper } from "@fluxiq/contracts/environment-nodes";
import { extractRecordedNode, hasSecretNode, isJsonRecord, readEmbeddedHtmlAttr, readLowerAttr } from "../node";

type UploadedFile = { name: string; mimeType: string; contentBase64: string };

function readUploadedFiles(payload: JsonObject | undefined): UploadedFile[] {
  const raw = payload?.files;
  if (!Array.isArray(raw)) return [];
  const files: UploadedFile[] = [];
  for (const item of raw) {
    if (!isJsonRecord(item)) continue;
    if (typeof item.name === "string" && typeof item.mimeType === "string" && typeof item.contentBase64 === "string") {
      files.push({ name: item.name, mimeType: item.mimeType, contentBase64: item.contentBase64 });
    }
  }
  return files;
}

function readCheckedState(node: EnvironmentNode, payload: JsonObject | undefined): boolean | undefined {
  if (typeof payload?.checked === "boolean") return payload.checked;
  if (payload?.inputValue === "true") return true;
  if (payload?.inputValue === "false") return false;
  if (node.attributes.checked === true) return true;
  if (node.attributes.unchecked === true) return false;
  return undefined;
}

function isSelectTarget(node: EnvironmentNode, payload: JsonObject | undefined, tag: string | undefined, kind: string | undefined): boolean {
  if (tag === "select" || kind === "select") return true;
  if (
    typeof payload?.option === "string" ||
    typeof payload?.selectedOption === "string" ||
    typeof payload?.selectedLabel === "string"
  ) {
    return true;
  }
  return Array.isArray(node.attributes.options) && node.attributes.options.length > 0 && tag !== "input" && tag !== "textarea";
}

function isCheckTarget(
  payload: JsonObject | undefined,
  kind: string | undefined,
  role: string | undefined,
  inputType: string | undefined
): boolean {
  if (typeof payload?.checked === "boolean") return true;
  const checkKinds = new Set(["checkbox", "radio", "switch"]);
  return (
    (inputType !== undefined && checkKinds.has(inputType)) ||
    (role !== undefined && checkKinds.has(role)) ||
    (kind !== undefined && checkKinds.has(kind))
  );
}

/** Maps `web.element.input_changed` and `web.element.changed` to `upload`, `select`, `check`, `clear`, or `type`. */
export const mapInputChangedEvent: EnvironmentRecordingMapper = (event) => {
  const node = extractRecordedNode(event.target);
  if (!node) return null;
  const payload = isJsonRecord(event.payload) ? event.payload : undefined;
  const tag = readLowerAttr(node, "tag");
  const role = readLowerAttr(node, "role");
  const kind = readLowerAttr(node, "kind");
  const rawInputType =
    typeof payload?.inputType === "string"
      ? payload.inputType.trim().toLowerCase()
      : typeof payload?.controlType === "string"
        ? payload.controlType.trim().toLowerCase()
        : readEmbeddedHtmlAttr(node, "type");

  if (rawInputType === "file" || kind === "file") {
    const files = readUploadedFiles(payload);
    if (files.length > 0) return { action: "upload", params: { target: node, files } };
    if (payload?.hasValue === false || payload?.inputValue === "") return null;
    const hasSecretUpload = hasSecretNode(node);
    const hasReportedFile = payload?.hasValue === true || (typeof payload?.inputValue === "string" && payload.inputValue !== "");
    return hasSecretUpload || hasReportedFile ? { action: "upload", params: { target: node, files: [] } } : null;
  }

  if (isSelectTarget(node, payload, tag, kind)) {
    const option =
      typeof payload?.option === "string"
        ? payload.option
        : typeof payload?.selectedOption === "string"
          ? payload.selectedOption
          : typeof payload?.selectedLabel === "string"
            ? payload.selectedLabel
            : typeof payload?.inputValue === "string"
              ? payload.inputValue
              : "";
    return option !== "" ? { action: "select", params: { target: node, option } } : null;
  }

  if (isCheckTarget(payload, kind, role, rawInputType)) {
    const checked = readCheckedState(node, payload);
    return typeof checked === "boolean" ? { action: "check", params: { target: node, checked } } : null;
  }

  const rawText =
    typeof payload?.text === "string"
      ? payload.text
      : typeof payload?.inputValue === "string"
        ? payload.inputValue
        : undefined;
  const submit = payload?.submit === true;
  if (hasSecretNode(node) && rawText === undefined) {
    return { action: "type", params: submit ? { target: node, text: "", submit: true } : { target: node, text: "" } };
  }
  if (rawText === "") return { action: "clear", params: { target: node } };
  if (typeof rawText === "string") {
    return { action: "type", params: submit ? { target: node, text: rawText, submit: true } : { target: node, text: rawText } };
  }
  return null;
};
