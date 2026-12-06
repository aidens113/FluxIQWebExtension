// The web as one environment of Core's (`defineEnvironment`): what a node on a
// page is (its attributes, their weights, what of it the model reads), what a
// client can do there, and where a FluxNode may run. Shared by the host and the
// client, so nothing here imports a Node module or a browser API. It registers
// nothing: the web still runs on its own binding until t1134 unit 2 moves it.

export type { WebLayerFlags } from "./attributes";
export {
  WEB_ENVIRONMENT_GUIDANCE,
  WEB_ENVIRONMENT_GUIDANCE_VERSION,
  WEB_ENVIRONMENT_SCRIPT_EXAMPLES,
  WEB_ENVIRONMENT_SCRIPT_GUIDANCE,
  WEB_ENVIRONMENT_SYSTEM_INSTRUCTIONS,
  webEnvironmentRejectionNext,
  type WebRejectionContext,
  type WebScriptExamples,
  type WebScriptGuidance
} from "./guidance";
export { webEnvironment } from "./web-environment";
