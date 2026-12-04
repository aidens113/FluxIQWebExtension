// Test support: runs the collector and lets its finalizers run, so a test can
// see what nothing holds any more.

import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";

setFlagsFromString("--expose-gc");
const gc = runInNewContext("gc") as () => void;

export async function collect(): Promise<void> {
  for (let pass = 0; pass < 3; pass += 1) {
    // A weak reference read in this job keeps its object until the job ends.
    await new Promise((resolve) => setTimeout(resolve, 0));
    gc();
  }
  await new Promise((resolve) => setTimeout(resolve, 0));
}
