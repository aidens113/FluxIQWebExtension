// Reads a message an add-on sent. Closed union: anything else is a refusal with a code, never a throw.

import { ADD_ON_API_VERSION } from "./api-version";
import { ADD_ON_MESSAGES } from "./messages";
import { ADD_ON_CAPABILITIES, type AddOnCapability } from "./capability";
import { refuse, type AddOnRefusal } from "./refusal";
import { NEED_DECLINE_REASONS, type NeedDeclineReason } from "./need/index";

export type AddOnHello = {
  type: typeof ADD_ON_MESSAGES.hello;
  apiVersion: number;
  name: string;
  version: string;
  publisher: string;
  capabilities: AddOnCapability[];
  deadlineMs: number;
};

export type AddOnNeedOutcome = {
  type: typeof ADD_ON_MESSAGES.needOutcome;
  offerId: string;
  outcome: "resolved" | "handed_off" | "declined";
  untilMs?: number;
  reason?: NeedDeclineReason;
  final?: boolean;
};

export type ParsedAddOnMessage = AddOnHello | AddOnNeedOutcome;


function text(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

export function parseAddOnMessage(message: unknown): ParsedAddOnMessage | AddOnRefusal {
  if (typeof message !== "object" || message === null) return refuse("invalid_message");
  const m = message as Record<string, unknown>;
  if (typeof m.fluxiqAddOn !== "number") return refuse("invalid_message");
  if (m.fluxiqAddOn !== 1) return refuse("api_version_unsupported", [ADD_ON_API_VERSION]);
  if (typeof m.type !== "string" || !m.type.startsWith("fluxiq.addon.")) return refuse("unknown_type");

  if (m.type === ADD_ON_MESSAGES.hello) {
    if (typeof m.apiVersion !== "number" || !Number.isInteger(m.apiVersion)) return refuse("invalid_message");
    if (m.apiVersion !== ADD_ON_API_VERSION) return refuse("api_version_unsupported", [ADD_ON_API_VERSION]);
    const caps = m.capabilities;
    if (!Array.isArray(caps) || !caps.every((c) => (ADD_ON_CAPABILITIES as readonly unknown[]).includes(c))) return refuse("invalid_message");
    if (!text(m.name) || !text(m.version) || !text(m.publisher)) return refuse("invalid_message");
    if (typeof m.deadlineMs !== "number" || !Number.isFinite(m.deadlineMs) || m.deadlineMs <= 0) return refuse("invalid_message");
    return {
      type: ADD_ON_MESSAGES.hello,
      apiVersion: m.apiVersion,
      name: m.name,
      version: m.version,
      publisher: m.publisher,
      capabilities: [...new Set(caps as AddOnCapability[])],
      deadlineMs: m.deadlineMs
    };
  }

  if (m.type === ADD_ON_MESSAGES.needOutcome) {
    if (!text(m.offerId)) return refuse("invalid_message");
    if (m.outcome !== "resolved" && m.outcome !== "handed_off" && m.outcome !== "declined") return refuse("invalid_message");
    if (m.reason !== undefined && !(NEED_DECLINE_REASONS as readonly unknown[]).includes(m.reason)) return refuse("invalid_message");
    if (m.untilMs !== undefined && (typeof m.untilMs !== "number" || !Number.isFinite(m.untilMs))) return refuse("invalid_message");
    if (m.final !== undefined && typeof m.final !== "boolean") return refuse("invalid_message");
    return {
      type: ADD_ON_MESSAGES.needOutcome,
      offerId: m.offerId,
      outcome: m.outcome,
      ...(m.untilMs !== undefined ? { untilMs: m.untilMs } : {}),
      ...(m.reason !== undefined ? { reason: m.reason as NeedDeclineReason } : {}),
      ...(m.final !== undefined ? { final: m.final } : {})
    };
  }

  return refuse("unknown_type");
}
