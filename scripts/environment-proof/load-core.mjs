// Core's environment-node code and the web's definition, bundled from memory:
// the definition from source, and Core from its built output (what the product
// runs) or, with `source`, from its sources, so a change there is measured
// before it is built. Nothing is written.

import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repository = fileURLToPath(new URL("../../", import.meta.url));
const corePackages = path.resolve(repository, "..", "!FluxIQ", "packages");

const ENTRY = `
export { webEnvironment } from "./domain/src/environment";
export { isSensitiveFieldSignature } from "./domain/src/sensitivity/signature";
export { checkEnvironmentView, environmentViewSchema } from "@fluxiq/contracts/environment-nodes";
export { EnvironmentNodeIds, EnvironmentViewSession, environmentNodeRules, renderEnvironmentView, screenedEnvironmentViewText } from "core-environment-nodes";
export { estimateAutomationStudioLlmTokensFromUtf8Bytes as estimateTokensFromBytes } from "core-token-estimate";
`;

/**
 * The web's environment and the Core code that names, checks and renders its nodes.
 *
 * @param {"dist" | "source"} from which Core to load
 */
export async function loadCore(from) {
  const { build } = createRequire(path.join(repository, "domain", "package.json"))("esbuild");
  const [directory, extension] = from === "source" ? ["src", "ts"] : ["dist", "js"];
  const file = (name, ...rest) => path.join(corePackages, name, directory, `${path.join(...rest)}.${extension}`);
  const bundled = await build({
    stdin: { contents: ENTRY, resolveDir: repository, loader: "ts", sourcefile: "environment-proof-entry.ts" },
    alias: {
      "@fluxiq/contracts/environment-nodes": file("contracts", "environment-nodes"),
      "@fluxiq/contracts/fluxnode": file("contracts", "fluxnode"),
      "core-environment-nodes": file("fluxiq", "runtime", "environment-nodes", "index"),
      "core-token-estimate": file("fluxiq", "runtime", "models", "limits", "index")
    },
    bundle: true,
    platform: "node",
    target: ["node22"],
    format: "esm",
    write: false,
    logLevel: "silent"
  });
  return await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString("base64")}`);
}
