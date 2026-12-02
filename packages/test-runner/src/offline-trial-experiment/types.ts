// The shape the surviving oracle tool reports: counts and codes only, no page text or typed value.

/** The task's own oracle over a run's stored rows: counts and codes only. */
export type OracleVerdict = Readonly<{
  runId: string;
  passed: boolean;
  datasets: number;
  storedRecords: number;
  expectedRecords: number;
  matchedRecords: number;
  matchedInAnyOrder: number;
  expectedFields: number;
  presentFields: number;
  /** The first failed assertion's category and message, which names steps, counts and field names, never a value. */
  failure: Readonly<{ category: string; message: string }> | null;
}>;

