// The recovery matrix ran hand-authored candidate scripts, saved through Core's bootstrap acceptor and adaptation path,
// then run headed. Those modes are removed (FluxNodes through `@fluxiq/sdk` are the only way into Core's build and run
// engine), and the recovery ladder's behaviour is proved by Core's offline engine over a Flow's recordings. The entry
// stays only so `cli.ts` and `commands.ts` keep compiling; it reports one failed case and exits non-zero until the lead
// deletes the registration (t1114 D2b report).
const REASON = "removed_candidate_script_matrix";

export function recoveryMatrixStatus(): string {
  return REASON;
}

export async function runRecoveryMatrix(_selection: object, _context: object): Promise<{ matrixRunId: string; directory: string; results: readonly { caseId: string; verdict: string; reasons: readonly string[] }[] }> {
  return { matrixRunId: "removed", directory: "", results: [{ caseId: "removed", verdict: "failed", reasons: [REASON] }] };
}
