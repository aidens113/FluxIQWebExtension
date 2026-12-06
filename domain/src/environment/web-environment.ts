import { defineEnvironment } from "@fluxiq/contracts/environment-nodes";
import { WEB_AUTOMATION_DOMAIN_ID } from "../constants";
import { webEnvironmentActions } from "./actions";
import { webEnvironmentAttributes } from "./attributes";
import { webEnvironmentCheck } from "./check";
import { WEB_ENVIRONMENT_GUIDANCE } from "./guidance";
import { webEnvironmentIdentity } from "./identity";
import { webEnvironmentRecording } from "./recording";
import { webEnvironmentResult } from "./result";
import { webEnvironmentScopeAllows, webEnvironmentScopeAtStart, webEnvironmentStart } from "./scope";
import { webEnvironmentTrace } from "./trace";

/**
 * The web as Core's environment.
 *
 * It names no `lastingAct`: what a press would lastingly do is the model's own
 * declaration, gated by Core, and never FluxIQ's reading of what a control looks
 * like (`runtime/llm-evidence/permission.ts`). It names no `recording` yet: a
 * recorded act becomes an action call once the recorder sends environment nodes,
 * which is unit 2's.
 */
export const webEnvironment = defineEnvironment({
  id: WEB_AUTOMATION_DOMAIN_ID,
  runtime: "web",
  title: "Web page",
  words: { view: "page", node: "control" },
  attributes: webEnvironmentAttributes,
  identity: webEnvironmentIdentity,
  actions: webEnvironmentActions,
  check: webEnvironmentCheck,
  result: webEnvironmentResult,
  recording: webEnvironmentRecording,
  trace: webEnvironmentTrace,
  scope: { start: webEnvironmentStart, allows: webEnvironmentScopeAllows, atStart: webEnvironmentScopeAtStart },
  guidance: WEB_ENVIRONMENT_GUIDANCE
});
