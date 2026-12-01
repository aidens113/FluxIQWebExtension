// How much of what a capture holds the model is shown at once, by default: the
// page view's repeated lists (`./token-projection.ts`) and a read's returned
// rows (`../../node-run/read/row-preview.ts`, t1122).
//
// The user (2026-11-28): "this should ONLY apply to what the model sees", and
// "we can cap it by tokens before collapsing a list". So the allowance is in
// tokens, measured with Core's estimator (UTF-8 bytes / 3, rounded up), and
// every count it produces is named as an estimate. It never limits a capture,
// an extraction, a Flow's data, a replay or a saved result. The figure is the
// lead's implementation choice for the full-page plan (20,000 estimated tokens).

import { estimateAutomationStudioLlmTokensFromUtf8Bytes } from "fluxiq/runtime/models";
import type { WebLlmViewProjectionOptions } from "./token-projection";

const ENCODER = new TextEncoder();

/** The default model-view allowance and its estimator; a runtime may pass its own (`../../tools.ts`). */
export const WEB_LLM_MODEL_VIEW_ALLOWANCE: WebLlmViewProjectionOptions = Object.freeze({
  tokenAllowance: 20_000,
  estimateTokens: (text: string) => ({ estimatedTokens: estimateAutomationStudioLlmTokensFromUtf8Bytes(ENCODER.encode(text).length), method: "core:utf8-bytes/3 (estimate)" })
});
