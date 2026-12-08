import { ADD_ON_CAPABILITIES, type AddOnCapability } from "./capability";
import type { AddOnRecord } from "./record";

const STATUSES: readonly unknown[] = ["pending", "active", "revoked"];

function isCapabilityList(value: unknown): value is AddOnCapability[] {
  return Array.isArray(value) && value.every((item) => (ADD_ON_CAPABILITIES as readonly unknown[]).includes(item));
}

function isRecord(value: unknown): value is AddOnRecord {
  if (typeof value !== "object" || value === null) return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.addOnId === "string" &&
    typeof r.name === "string" &&
    typeof r.publisher === "string" &&
    typeof r.version === "string" &&
    typeof r.apiVersion === "number" &&
    isCapabilityList(r.requested) &&
    isCapabilityList(r.granted) &&
    STATUSES.includes(r.status) &&
    typeof r.order === "number" &&
    typeof r.deadlineMs === "number" &&
    typeof r.firstSeenAt === "number" &&
    (r.decidedAt === null || typeof r.decidedAt === "number")
  );
}

/** True for a stored list in which every record is whole. Anything else is read as no records. */
export function isAddOnRecords(value: unknown): value is AddOnRecord[] {
  return Array.isArray(value) && value.every(isRecord);
}
