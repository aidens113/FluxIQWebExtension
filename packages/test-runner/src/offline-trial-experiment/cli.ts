// The changed-read gate tool's command line (trace plan P5). Provider-free: it never calls a model, starts a Lab run
// or calls any Core build or run entry; it reaches a browser only over recorded page snapshots with the network off.
// Point `--store` at a copied workspace's `.fluxiq` directory under `test-runs/`.
//
//   node packages/test-runner/dist/offline-trial-experiment/cli.js reads \
//     --store <copied .fluxiq dir> --project <projectId> --work <new dir under test-runs/> \
//     [--pairs strict|same-snapshot|none] [--pair-list <trace>@<seq>/<trace>@<seq>,...] \
//     [--one-per-fields <cap>] [--fidelity all|none] [--channel chrome|msedge] [--out <file>]
//
//   `--store` is copied to `--work` and only the copy is opened. Every trace is admitted as Core's offline runner
//   admits it; each changed-read pair (A, B) is asked of tier 2's reevaluator with Core's own request at A's cursor
//   carrying B's recorded command, and the answer is compared with B's recorded live result; a gap is reported with its
//   reason, never as a match. With `--fidelity all` (default) every recorded read is also run over its own snapshot and
//   compared with its live result. Headed Chrome (or Edge) over recorded snapshots, network off.
//
// The candidate trial, tier-1 correction and state-rule experiments were removed with Core's candidate, project and
// legacy build modes (t1114 D2b); the offline engine now replays a Flow's recordings through a FluxNode run.
// Exit codes: 0 done; 2 usage.

import { fileURLToPath } from "node:url";
import { READS_USAGE, readsCommand } from "./reads/index.js";

// dist/offline-trial-experiment -> repository root.
const repositoryRoot = fileURLToPath(new URL("../../../../", import.meta.url));
if (process.argv[2] === "reads") process.exit(await readsCommand(process.argv.slice(3), repositoryRoot));
process.stderr.write(`Only the reads command remains.\n${READS_USAGE}\n`);
process.exit(2);
