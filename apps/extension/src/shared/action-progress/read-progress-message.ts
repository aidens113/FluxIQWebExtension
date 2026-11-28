// A page's progress message, read as Core's contract or not at all: the kind and
// reason must be words of the closed sets, and the seconds a whole, positive
// number. Anything else is dropped, so nothing a page could write reaches Core.

import {
  CLIENT_GATEWAY_ACTION_PROGRESS_KINDS,
  CLIENT_GATEWAY_ACTION_PROGRESS_REASONS,
  type ClientGatewayActionProgress,
  type ClientGatewayActionProgressKind,
  type ClientGatewayActionProgressReason
} from "@fluxiq/contracts/client-gateway";
import { ACTION_PROGRESS_MESSAGE } from "./progress-message";

/** The longest a told wait may say it lasts: a day, far past any command's time. */
const MAX_SECONDS = 86_400;

/** The progress `message` carries, or `undefined` when it is not a well-formed progress message. */
export function readActionProgressMessage(message: unknown): ClientGatewayActionProgress | undefined {
  if (typeof message !== "object" || message === null) return undefined;
  const body = message as Record<string, unknown>;
  if (body["type"] !== ACTION_PROGRESS_MESSAGE) return undefined;
  const commandId = body["commandId"];
  const kind = body["kind"];
  const reason = body["reason"];
  const seconds = body["seconds"];
  if (typeof commandId !== "string" || commandId === "") return undefined;
  if (!isKind(kind)) return undefined;
  if (reason !== undefined && !isReason(reason)) return undefined;
  if (seconds !== undefined && !(typeof seconds === "number" && Number.isInteger(seconds) && seconds > 0 && seconds <= MAX_SECONDS)) return undefined;
  const progress: ClientGatewayActionProgress = { commandId, kind };
  if (reason !== undefined) progress.reason = reason;
  if (seconds !== undefined) progress.seconds = seconds;
  return progress;
}

function isKind(value: unknown): value is ClientGatewayActionProgressKind {
  return (CLIENT_GATEWAY_ACTION_PROGRESS_KINDS as readonly unknown[]).includes(value);
}

function isReason(value: unknown): value is ClientGatewayActionProgressReason {
  return (CLIENT_GATEWAY_ACTION_PROGRESS_REASONS as readonly unknown[]).includes(value);
}
