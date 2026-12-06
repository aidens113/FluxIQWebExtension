// Core's environment code and the web's definition, bundled from memory: the
// definition from source, and Core from its built output (what the product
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
export { EnvironmentNodeIds, EnvironmentViewSession, environmentNodeRules, renderEnvironmentView, screenedEnvironmentViewText } from "core/runtime/environment-nodes";
export { estimateAutomationStudioLlmTokensFromUtf8Bytes as estimateTokensFromBytes } from "core/runtime/models/limits";
export { automationStudioLlmProviderWithModelProjection, packAutomationStudioLlmContext } from "core/runtime/llm";
export { EnvironmentRunViews, environmentEvidenceRuntime, environmentSystemInstructions } from "core/framework/environments/evidence";
export { environmentNames } from "core/framework/environments/names";
export { EnvironmentViewStore } from "core/framework/environments/views";
export {
  buildEnvironmentViewFromSnapshot,
  captureEnvironmentView,
  describeElementAsEnvironmentNode,
  mergeFrameEnvironmentViews,
  parseEnvironmentRef,
  resolveEnvironmentRef
} from "./apps/extension/src/content/environment-view";
`;

/**
 * The web's environment and the Core code that names, checks and renders its
 * nodes and writes a model's request about them.
 *
 * @param {"dist" | "source"} from which Core to load
 */
export async function loadCore(from) {
  const { build } = createRequire(path.join(repository, "domain", "package.json"))("esbuild");
  const [directory, extension] = from === "source" ? ["src", "ts"] : ["dist", "js"];
  const file = (name, ...rest) => path.join(corePackages, name, directory, `${path.join(...rest)}.${extension}`);
  const core = {
    name: "core",
    setup(on) {
      on.onResolve({ filter: /^core\// }, (args) => ({ path: file("fluxiq", args.path.slice("core/".length), "index") }));
      on.onResolve({ filter: /^@fluxiq\/contracts\// }, (args) => ({ path: file("contracts", args.path.slice("@fluxiq/contracts/".length)) }));
      on.onResolve({ filter: /^@fluxiq-web-extension\/domain$/ }, () => ({ path: path.join(repository, "domain", "src", "index.ts") }));
      on.onResolve({ filter: /^@fluxiq-web-extension\/domain\/client$/ }, () => ({ path: path.join(repository, "domain", "src", "client", "index.ts") }));
      // Nothing here opens a store, and its native module cannot be bundled.
      on.onResolve({ filter: /^sqlite3$/ }, () => ({ path: "sqlite3", namespace: "unused" }));
      on.onLoad({ filter: /.*/, namespace: "unused" }, () => ({ contents: "export default {};" }));
    }
  };
  const bundled = await build({
    stdin: { contents: ENTRY, resolveDir: repository, loader: "ts", sourcefile: "environment-proof-entry.ts" },
    plugins: [core],
    bundle: true,
    platform: "node",
    target: ["node22"],
    format: "esm",
    write: false,
    logLevel: "silent"
  });
  return await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString("base64")}`);
}
