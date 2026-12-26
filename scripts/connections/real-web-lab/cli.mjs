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
    suite: "12",
    batch: undefined,
    industry: undefined,
    tier: undefined,
    offset: 0,
    limit: undefined,
    only: undefined,
    jsonOut: undefined,
    timeoutMs: DEFAULT_TASK_TIMEOUT_MS,
    flowStorePath: DEFAULT_FLOW_STORE_PATH,
    freshFlows: false,
    headed: false,
    headedCount: 3,
    concurrency: 4,
    chromeMode: "playwright",
    chromeExe: undefined,
    chromeProfile: undefined
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--suite" && argv[i + 1]) {
      args.suite = argv[i + 1].trim();
      i += 1;
    } else if (token.startsWith("--suite=")) {
      args.suite = token.slice("--suite=".length).trim();
    } else if (token === "--batch" && argv[i + 1]) {
      const b = Number(argv[i + 1]);
      if (Number.isInteger(b) && b >= 1 && b <= 20) args.batch = b;
      i += 1;
    } else if (token.startsWith("--batch=")) {
      const b = Number(token.slice("--batch=".length));
      if (Number.isInteger(b) && b >= 1 && b <= 20) args.batch = b;
    } else if (token === "--industry" && argv[i + 1]) {
      args.industry = argv[i + 1].trim();
      i += 1;
    } else if (token.startsWith("--industry=")) {
      args.industry = token.slice("--industry=".length).trim();
    } else if (token === "--tier" && argv[i + 1]) {
      args.tier = argv[i + 1].trim();
      i += 1;
    } else if (token.startsWith("--tier=")) {
      args.tier = token.slice("--tier=".length).trim();
    } else if (token === "--offset" && argv[i + 1]) {
      const n = Number(argv[i + 1]);
      if (Number.isInteger(n) && n >= 0) args.offset = n;
      i += 1;
    } else if (token === "--limit" && argv[i + 1]) {
      const n = Number(argv[i + 1]);
      if (Number.isInteger(n) && n >= 1) args.limit = n;
      i += 1;
    } else if (token === "--only" && argv[i + 1]) {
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
    } else if (token === "--headed") {
      args.headed = true;
    } else if (token === "--headless-only") {
      args.headed = false;
      args.headedCount = 0;
    } else if (token === "--headed-count" && argv[i + 1]) {
      const n = Number(argv[i + 1]);
      if (Number.isInteger(n) && n >= 0) args.headedCount = n;
      i += 1;
    } else if (token.startsWith("--headed-count=")) {
      const n = Number(token.slice("--headed-count=".length));
      if (Number.isInteger(n) && n >= 0) args.headedCount = n;
    } else if (token === "--concurrency" && argv[i + 1]) {
      const n = Number(argv[i + 1]);
      if (Number.isInteger(n) && n >= 1 && n <= 8) args.concurrency = n;
      i += 1;
    } else if (token.startsWith("--concurrency=")) {
      const n = Number(token.slice("--concurrency=".length));
      if (Number.isInteger(n) && n >= 1 && n <= 8) args.concurrency = n;
    } else if (token === "--chrome-mode" && argv[i + 1]) {
      args.chromeMode = argv[i + 1].trim();
      i += 1;
    } else if (token.startsWith("--chrome-mode=")) {
      args.chromeMode = token.slice("--chrome-mode=".length).trim();
    } else if (token === "--chrome-exe" && argv[i + 1]) {
      args.chromeExe = argv[i + 1].trim();
      i += 1;
    } else if (token.startsWith("--chrome-exe=")) {
      args.chromeExe = token.slice("--chrome-exe=".length).trim();
    } else if (token === "--chrome-profile" && argv[i + 1]) {
      args.chromeProfile = path.resolve(argv[i + 1].trim());
      i += 1;
    } else if (token.startsWith("--chrome-profile=")) {
      args.chromeProfile = path.resolve(token.slice("--chrome-profile=".length).trim());
    } else if (token === "--help" || token === "-h") {
      console.log(
        "Usage: node scripts/connections/real-web-lab.mjs [--suite 12|100|commerce200|listings100|listings200|all] [--batch 1..20] [--tier major|mid|small] [--offset N] [--limit N] [--only id1,id2] [--headed] [--headed-count 3] [--chrome-mode playwright|stock-chat] [--chrome-exe path] [--chrome-profile dir] [--json out.json] [--timeout-ms 45000] [--flow-store path] [--fresh-flows]"
      );
      process.exit(0);
    }
  }
  return args;
}
