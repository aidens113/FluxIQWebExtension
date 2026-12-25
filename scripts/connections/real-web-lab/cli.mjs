import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

export const REPO_ROOT = path.resolve(HERE, "..", "..", "..");
export const OWNER_CALLER = Object.freeze({ principal: "owner", policy: "FluxNodeRunner", via: "open_mode" });
export const DEFAULT_TASK_TIMEOUT_MS = 45_000;
export const DEFAULT_FLOW_STORE_PATH = path.join(REPO_ROOT, ".fluxiq", "real-web-lab", "compiled-flows.json");
export const ACTION_DISPATCH_TIMEOUT_MS = 12_000;

export function parseArgs(argv) {
  const args = {
    only: undefined,
    jsonOut: undefined,
    timeoutMs: DEFAULT_TASK_TIMEOUT_MS,
    flowStorePath: DEFAULT_FLOW_STORE_PATH,
    freshFlows: false
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--only" && argv[i + 1]) {
      args.only = new Set(argv[i + 1].split(",").map((s) => s.trim()).filter(Boolean));
      i += 1;
    } else if (token.startsWith("--only=")) {
      args.only = new Set(token.slice("--only=".length).split(",").map((s) => s.trim()).filter(Boolean));
    } else if (token === "--json" && argv[i + 1]) {
      args.jsonOut = path.resolve(argv[i + 1]);
      i += 1;
    } else if (token.startsWith("--json=")) {
      args.jsonOut = path.resolve(token.slice("--json=".length));
    } else if (token === "--timeout-ms" && argv[i + 1]) {
      const n = Number(argv[i + 1]);
      if (Number.isFinite(n) && n >= 5_000) args.timeoutMs = Math.trunc(n);
      i += 1;
    } else if (token === "--flow-store" && argv[i + 1]) {
      args.flowStorePath = path.resolve(argv[i + 1]);
      i += 1;
    } else if (token === "--fresh-flows") {
      args.freshFlows = true;
    } else if (token === "--help" || token === "-h") {
      console.log(
        "Usage: node scripts/connections/real-web-lab.mjs [--only id1,id2] [--json out.json] [--timeout-ms 45000] [--flow-store path] [--fresh-flows]"
      );
      process.exit(0);
    }
  }
  return args;
}
