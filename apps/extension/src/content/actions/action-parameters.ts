import type { ResolvedTarget } from "../action-runtime";
import type { BrowserActionCommand, WebAutomationUploadFile } from "../types";
import type { ContentActionDependencies } from "./types";

type ParameterizedAction = BrowserActionCommand & {
  readonly target?: { readonly ref?: unknown } | undefined;
  readonly parameters?: Readonly<Record<string, unknown>> | undefined;
  readonly ref?: unknown;
};

/** Normalizes both `"web-automation.<verb>"` and legacy `"web.dom.<verb>"` to the short action verb name. */
export function contentVerbName(actionType: string): string {
  if (actionType.startsWith("web-automation.")) return actionType.slice("web-automation.".length);
  if (actionType.startsWith("web.dom.")) return actionType.slice("web.dom.".length);
  return actionType;
}

/** Reads an optional string parameter from `action.parameters`. */
export function parameterString(action: BrowserActionCommand, key: string): string | undefined {
  const value = (action as ParameterizedAction).parameters?.[key];
  return typeof value === "string" ? value : undefined;
}

/** Reads an optional boolean parameter from `action.parameters`. */
export function parameterBoolean(action: BrowserActionCommand, key: string): boolean | undefined {
  const value = (action as ParameterizedAction).parameters?.[key];
  return typeof value === "boolean" ? value : undefined;
}

/** Reads an optional environment node ref from `action.parameters[key]` or `action.target.ref`. */
export function parameterRef(
  action: BrowserActionCommand,
  key: "target" | "list" | "control" = "target"
): string | undefined {
  const typed = action as ParameterizedAction;
  const fromParam = readRefValue(typed.parameters?.[key]);
  if (fromParam !== undefined) return fromParam;
  if (key === "target") return readRefValue(typed.target?.ref) ?? readRefValue(typed.ref);
  return undefined;
}

/** Reads the primary environment node ref carried anywhere on `action`. */
export function actionRefOf(
  action: BrowserActionCommand,
  preferredKey: "target" | "list" | "control" = "target"
): string | undefined {
  return parameterRef(action, preferredKey)
    ?? parameterRef(action, "target")
    ?? parameterRef(action, "list")
    ?? parameterRef(action, "control");
}

/** Resolves an explicit node `ref` through the injected dependencies without importing `action-runtime`. */
export function resolveActionRef(
  action: BrowserActionCommand,
  deps: ContentActionDependencies,
  ref: string
): ResolvedTarget {
  if (deps.resolveRef) return deps.resolveRef(ref, action.frameId);
  return deps.resolveTarget({
    ...action,
    target: { ref },
    parameters: { target: ref }
  } as BrowserActionCommand);
}

/** Reads validated upload file entries from `action.parameters.files`. */
export function parameterUploadFiles(action: BrowserActionCommand): WebAutomationUploadFile[] | undefined {
  const raw = (action as ParameterizedAction).parameters?.files;
  if (!Array.isArray(raw)) return undefined;
  const files: WebAutomationUploadFile[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item === null) continue;
    const candidate = item as { name?: unknown; mimeType?: unknown; contentBase64?: unknown };
    if (
      typeof candidate.name === "string"
      && typeof candidate.mimeType === "string"
      && typeof candidate.contentBase64 === "string"
    ) {
      files.push({ name: candidate.name, mimeType: candidate.mimeType, contentBase64: candidate.contentBase64 });
    }
  }
  return files;
}

function readRefValue(value: unknown): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    const nested = (value as { ref?: unknown }).ref;
    if (typeof nested === "string") {
      const trimmed = nested.trim();
      return trimmed.length > 0 ? trimmed : undefined;
    }
  }
  return undefined;
}
