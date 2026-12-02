// `lab recorded-replay` and `lab recorded-capture` drove an in-process Automation Studio service through the removed
// bootstrap-adaptation build entry. FluxNode runs through `@fluxiq/sdk` are the only way into Core's build engine, and
// the offline engine replays a Flow's recordings now, so these two entries report "removed" and exit non-zero until the
// lead deletes their registration in `cli.ts` and `commands.ts` (t1114 D2b report).
const REMOVED = "removed_in_process_build_entry" as const;

export async function runRecordedReplayCommand(_input: object): Promise<{ status: string }> {
  return { status: REMOVED };
}

export async function runRecordedCaptureCommand(_input: object): Promise<{ complete: boolean; status: string }> {
  return { complete: false, status: REMOVED };
}
