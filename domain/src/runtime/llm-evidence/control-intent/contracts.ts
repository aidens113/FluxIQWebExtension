import type { WebPlanControlIntent } from "../plan-resolution/control-intents";
import type { WebLlmSnapshotBinding } from "../sanitize";

/** Classify actual retained capture controls once per binding, by its own handles. */
export type WebLlmControlIntentCollector = (binding: WebLlmSnapshotBinding) => ReadonlyMap<string, WebPlanControlIntent>;
