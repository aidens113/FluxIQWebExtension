import type { JsonObject } from "fluxiq/core";

export const WEB_AUTOMATION_UPLOAD_STATE_PREFIX = "web.upload.";

export function webAutomationUploadStatePath(key: string): string {
  return `${WEB_AUTOMATION_UPLOAD_STATE_PREFIX}${key}`;
}

export function webAutomationUploadBinding(key: string): JsonObject {
  return { $state: { path: webAutomationUploadStatePath(key) } };
}

export function webAutomationUploadBindingPath(value: unknown): string | undefined {
  const binding = objectValue(objectValue(value)?.$state);
  const path = typeof binding?.path === "string" ? binding.path : undefined;
  return path?.startsWith(WEB_AUTOMATION_UPLOAD_STATE_PREFIX) ? path : undefined;
}

function objectValue(value: unknown): JsonObject | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : undefined;
}
