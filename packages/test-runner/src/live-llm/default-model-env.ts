// The default model every Core the Lab starts builds a new Flow on, written into
// the run's `fluxiq.settings.json` as `settings.model` (settings plan, E5/E9).
//
// A build started from the extension's chat makes its Flow inside Core's
// `flow.createHere` command, and that Flow names no model, so the build runs on
// Core's `model` setting (`deepseek-flash` when unset, and a value Core is not
// configured for stops it at start). The Lab writes the run's `--llm-model`
// into `fluxiq.settings.json`, so a chat build can be compared on another model
// (t233). It is read from the flag and from nothing else -- not the Lab's own
// environment, not `.env`. Live runs without `--llm-model` explicitly write
// their selected provider's Lab default, Claude Haiku by default. Provider-free
// runs omit `model`. This is the developer's and the Lab's knob, not the
// product's model setting.

import { resolveAutomationStudioLlmDefaultModel } from "fluxiq/automation";
import { DEFAULT_LLM_PROVIDER, defaultLlmModelForProvider, isLlmModelForProvider, isLlmProvider } from "@fluxiq-web-extension/test-contracts";

/** The flag that sets it for one run: the same `--llm-model` the run's profile names its model with. */
export const LAB_DEFAULT_MODEL_FLAG = "--llm-model";

/**
 * The model to write into Core's per-run `fluxiq.settings.json` (`settings.model`),
 * or the selected provider's default for a live run, or `undefined` for a provider-free run.
 * A model Core is not configured for is refused here, through Core's own resolver, so the Lab
 * never starts a Core that would stop on it.
 */
export function labDefaultModelValue(args: readonly string[] = process.argv): string | undefined {
  const at = args.indexOf(LAB_DEFAULT_MODEL_FLAG);
  if (at < 0 && !args.includes("--live-llm")) return undefined;
  const providerAt = args.indexOf("--llm-provider");
  const provider = providerAt < 0 ? DEFAULT_LLM_PROVIDER : args[providerAt + 1];
  if (!isLlmProvider(provider)) throw new Error("--llm-provider must be anthropic or deepseek");
  const flagged = at < 0 ? defaultLlmModelForProvider(provider) : args[at + 1];
  if (flagged === undefined || flagged.startsWith("--")) throw new Error(`${LAB_DEFAULT_MODEL_FLAG} needs a model id, such as claude-sonnet-5-5`);
  try {
    resolveAutomationStudioLlmDefaultModel(flagged);
  } catch (error) {
    throw new Error(`${LAB_DEFAULT_MODEL_FLAG} ${flagged} cannot be the default model of the run's Core: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!isLlmModelForProvider(provider, flagged)) throw new Error(`${LAB_DEFAULT_MODEL_FLAG} ${flagged} does not belong to --llm-provider ${provider}`);
  return flagged;
}
