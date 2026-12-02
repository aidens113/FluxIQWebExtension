import type { AutomationStudioLlmEvidenceRuntimeBinding } from "fluxiq/automation";

/**
 * The target check's two ends as Core's evidence binding states them. Core no longer publishes
 * these types by name, so they are read off the binding the domain implements.
 */
type CoreTargetCheck = NonNullable<AutomationStudioLlmEvidenceRuntimeBinding["validateTargetOverrideEvidence"]>;

/** The identity of the action whose target failed, as Core passes it to the target check. */
export type WebTargetCheckFailedAction = Parameters<CoreTargetCheck>[2];

/** What the target check answers: matched, resolved to a target, or absent / ambiguous. */
export type WebTargetCheckValidation = ReturnType<CoreTargetCheck>;
