import type { EnvironmentActionCall } from "@fluxiq/contracts/environment-nodes";

/** Validates `web-automation.read` arguments (single `target` or multi-field `fields`, never neither or both). */
export function checkReadAction(call: EnvironmentActionCall): true | string {
  const hasTarget = typeof call.params.target === "string" && call.params.target.trim().length > 0;
  const fields = call.params.fields;
  if (fields === undefined) {
    return hasTarget ? true : "read requires either target or fields.";
  }
  if (hasTarget) return "read accepts either target or fields, not both.";
  const entries = normalizeFieldEntries(fields);
  if (!entries || entries.length === 0) return "read fields must define at least one named field.";
  const seen = new Set<string>();
  for (const entry of entries) {
    if (!entry.valid) return entry.error;
    if (seen.has(entry.name)) return `duplicate read field name ${JSON.stringify(entry.name)}.`;
    seen.add(entry.name);
  }
  return true;
}

type FieldCheckEntry =
  | { valid: true; name: string }
  | { valid: false; error: string };

function normalizeFieldEntries(fields: unknown): FieldCheckEntry[] | undefined {
  if (Array.isArray(fields)) {
    return fields.map((item): FieldCheckEntry => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return { valid: false, error: "each read field must specify name and target or fallback." };
      }
      const record = item as Record<string, unknown>;
      const name = typeof record.name === "string" ? record.name.trim() : "";
      if (!name) return { valid: false, error: "each read field requires a non-empty name." };
      const hasTarget = typeof record.target === "string" && record.target.trim().length > 0;
      const hasFallback = typeof record.fallback === "string";
      if (!hasTarget && !hasFallback) {
        return { valid: false, error: `read field ${JSON.stringify(name)} requires target or fallback.` };
      }
      return { valid: true, name };
    });
  }
  if (fields && typeof fields === "object") {
    return Object.entries(fields).map(([rawName, spec]): FieldCheckEntry => {
      const name = rawName.trim();
      if (!name) return { valid: false, error: "each read field requires a non-empty name." };
      if (typeof spec === "string" && spec.trim().length > 0) return { valid: true, name };
      if (spec && typeof spec === "object" && !Array.isArray(spec)) {
        const record = spec as Record<string, unknown>;
        const hasTarget = typeof record.target === "string" && record.target.trim().length > 0;
        const hasFallback = typeof record.fallback === "string";
        if (hasTarget || hasFallback) return { valid: true, name };
      }
      return { valid: false, error: `read field ${JSON.stringify(name)} requires target or fallback.` };
    });
  }
  return undefined;
}
