import type { JsonValue } from "fluxiq/core";

/** Presentation metadata only; private captures and computed outputs never consume inline samples. */
export type WebAutomationReadPreview = {
  kind: "read_sample";
  countKind: "logical_rows" | "scalar_values" | "root_occurrences";
  totalCount: number;
  /** Intentionally selected private read outputs, distinct from source root/row count. */
  selectedCount?: number | undefined;
  sampledCount: number;
  omittedCount: number;
  values: JsonValue[];
};
