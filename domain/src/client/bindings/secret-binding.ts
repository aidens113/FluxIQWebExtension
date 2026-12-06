import type { JsonObject } from "fluxiq/core";

export const WEB_AUTOMATION_SECRET_STATE_PREFIX = "web.secret.";

export function webAutomationSecretStatePath(key: string): string {
  return `${WEB_AUTOMATION_SECRET_STATE_PREFIX}${key}`;
}

export function webAutomationSecretBinding(key: string): JsonObject {
  return { $state: { path: webAutomationSecretStatePath(key) } };
}

export function webAutomationSecretBindingPath(value: unknown): string | undefined {
  const binding = objectValue(objectValue(value)?.$state);
  const path = typeof binding?.path === "string" ? binding.path : undefined;
  return path?.startsWith(WEB_AUTOMATION_SECRET_STATE_PREFIX) ? path : undefined;
}

export function webAutomationUnresolvedSecretParameters(parameters: JsonObject): { parameter: string; path: string }[] {
  return Object.entries(parameters).flatMap(([parameter, value]) => {
    const path = webAutomationSecretBindingPath(value);
    return path === undefined ? [] : [{ parameter, path }];
  });
}

function objectValue(value: unknown): JsonObject | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : undefined;
}
