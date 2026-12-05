/**
 * The order attempts run in on one workspace, whatever they are attempts at: `prepare` is asked before each (with its
 * ordinal), `run` makes one, and `mayGoOn` may stop the series short with its reason once an attempt that has later ones
 * after it has ended. `runAttemptSeries` (a scenario's task) and `lab real-attempt` (a real site's) both run on it.
 */
export async function attemptsInOrder<Outcome>(input: { attempts: number; prepare?: (ordinal: number) => Promise<void>; run: (ordinal: number) => Promise<Outcome>; mayGoOn?: (outcome: Outcome) => Promise<string | undefined> }): Promise<{ outcomes: Outcome[]; stoppedShort?: string }> {
  const outcomes: Outcome[] = [];
  let stoppedShort: string | undefined;
  for (let ordinal = 1; ordinal <= input.attempts && stoppedShort === undefined; ordinal += 1) {
    await input.prepare?.(ordinal);
    const outcome = await input.run(ordinal);
    outcomes.push(outcome);
    if (ordinal < input.attempts) stoppedShort = await input.mayGoOn?.(outcome);
  }
  return { outcomes, ...(stoppedShort === undefined ? {} : { stoppedShort }) };
}
