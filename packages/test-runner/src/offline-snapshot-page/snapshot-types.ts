import type { WebAutomationActionCommand, WebAutomationActionResult } from "@fluxiq-web-extension/domain/node";

export type WebPageSnapshotPart = Readonly<{
  sha256: string;
  mediaType: string;
  role: "primary" | "resource";
  source: string | null;
  bytes: Uint8Array;
}>;

export type WebPageSnapshot = Readonly<{
  url: string;
  primary: WebPageSnapshotPart;
  resources: readonly WebPageSnapshotPart[];
  unavailable: number;
}>;

export type WebSnapshotSandboxObservations = Readonly<{
  scriptsRan: number;
  requestsLeaked: number;
  navigationsHeld: number;
  requestsRefused: number;
  scrollsPastEnd: number;
}>;

export type WebSnapshotPageEvaluation =
  | Readonly<{ status: "evaluated"; result: WebAutomationActionResult; observations: WebSnapshotSandboxObservations }>
  | Readonly<{ status: "unavailable"; reason: string; detail: string }>;

export type WebSnapshotPage = Readonly<{
  evaluate(snapshot: WebPageSnapshot, action: WebAutomationActionCommand): Promise<WebSnapshotPageEvaluation>;
}>;
