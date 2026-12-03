// Repository-specific configuration for structure-audit. This is the only
// file that differs between FluxIQ Core and this downstream web-extension
// repository; the entry point, context, baseline, and rules are mirrored
// from F:\!FluxIQ\scripts\structure-audit and must be changed there first.

import { PROVIDER_SECRET_ENVIRONMENT_VARIABLES } from "../provider-secret-environment.mjs";

// The provider key names come from the one list the Lab strips from every
// child environment, so this entry never restates it.
const PROVIDER_KEY_NAME = new RegExp(`^(${PROVIDER_SECRET_ENVIRONMENT_VARIABLES.join("|")})$`, "i");

export const CONFIG = {
  repository: "web-extension",

  // Directories whose basename marks a test root. Test files must live
  // directly inside one of these. "e2e" is a runner-owned root, not
  // co-location.
  testRootDirNames: ["tests", "e2e"],

  // Import specifiers that must never appear in this repository's sources.
  forbiddenImports: [
    {
      from: "domain/src",
      pattern: /^fluxiq\/automation\/(?:nodes|action-effect)$/,
      reason: "The neutral node pack is framework-owned. Import fluxiq/components/automation or its action-effect subpath."
    },
    {
      from: "apps/extension/src",
      pattern: /^fluxiq\/automation\/(?:nodes|action-effect)$/,
      reason: "Browser clients consume framework-owned nodes through fluxiq/components/automation."
    },
    {
      from: "domain/src",
      pattern: /^(?:fluxiq|@fluxiq\/[^/]+)\/(?:src|dist)(?:\/|$)|(?:^|\/)!FluxIQ\/packages\//,
      reason: "The web domain consumes only public Core package exports, never its source or build internals."
    },
    {
      from: "apps/extension/src",
      pattern: /^(?:fluxiq|@fluxiq\/[^/]+)\/(?:src|dist)(?:\/|$)|(?:^|\/)!FluxIQ\/packages\//,
      reason: "Browser clients consume only public Core package exports, never its source or build internals."
    }
  ],

  // Directory-scoped import boundaries: files under `from` must not import
  // anything resolving under `to`. AGENTS.md: domain code must not depend on
  // extension UI or browser implementation modules.
  importBoundaries: [
    {
      from: "domain/src",
      to: "apps/extension/src",
      reason: "domain code must not depend on extension UI or browser implementation modules."
    },
    {
      from: "packages/browser-host",
      to: "packages/test-runner",
      reason: "browser-host is product code that launches the customer's browsers; it must never depend on the test harness. The harness imports from it, not the reverse."
    }
  ],

  // Where browser bundles enter this repository, for the browser-imports rule:
  // nothing reachable from these by a value import may import a Node built-in
  // or an undeclared package. These are the sources of the extension's five
  // browser bundles; apps/extension/scripts/check-extension.mjs fails when they
  // stop matching the entries build-extension.mjs bundles.
  //
  // FluxIQ Core's specifiers are owned elsewhere: Core's own copy of this rule
  // walks from the modules this bundle enters Core through, and the same check
  // fails when the bundle enters Core through one Core does not list.
  browserBundles: {
    consumer: "the web extension's browser bundles",
    entries: [
      "apps/extension/src/background/index.ts",
      "apps/extension/src/content/index.ts",
      "apps/extension/src/page-world/index.ts",
      "apps/extension/src/popup/index.ts",
      "apps/extension/src/sidepanel/index.ts"
    ],
    ownedElsewhere: [{ pattern: /^fluxiq(\/|$)/ }, { pattern: /^@fluxiq\// }],
    browserPackages: ["@noble/hashes"]
  },

  // Paths whose files build values that must satisfy an external wire
  // contract, where no property may arrive through a spread. TypeScript runs
  // no excess-property check on a property a spread brings in, so a renamed or
  // deleted contract field leaves the wire with every gate green; that defect
  // shipped three times in the page-evidence contract before anyone noticed,
  // and 46 conditional spreads across the two producers below were removed to
  // close it. Each entry is a directory prefix or a single file, and its
  // `reason` and `remedy` go into the message a developer sees.
  //
  // Deliberately not the whole repository: an object spread is idiomatic and
  // harmless nearly everywhere, and there are ~1,460 of them here. What is out,
  // and why. The rest of `apps/extension/src/background/connection/` assembles
  // gateway payloads, runtime status and recording envelopes rather than the
  // evidence contract, and holds 47 spreads that this change does not touch;
  // `domain/src/client/` (the gateway mapping) and
  // `domain/src/runtime/llm-evidence/` (the sanitized downstream packet) are
  // wire-adjacent but would each need their own cleanup before they could be
  // listed; `apps/extension/src/shared/present.ts` itself builds by iterating
  // entries rather than by literal, so a spread there could not name a contract
  // field; `packages/test-runner/` is harness code that produces no contract.
  //
  // Configure a path only once it is clean. The finding is ratcheted like every
  // other rule's and `--update` never adds an entry, so a dirty path stays red
  // until it is fixed rather than being recorded away.
  contractSpreadPaths: [
    {
      path: "apps/extension/src/content/evidence",
      reason: "this directory is the content script's producer of the page-evidence wire contract",
      remedy: "Write each field by name through `present<T>()` (apps/extension/src/shared/present.ts), which omits the ones that are undefined and makes a deleted field a compile error."
    },
    {
      path: "apps/extension/src/background/connection/dom-snapshot.ts",
      reason: "this file is the second producer of that contract, rebuilding and merging every frame's evidence",
      remedy: "Write each field by name through `present<T>()` (apps/extension/src/shared/present.ts): its parameter type requires every contract key to be mentioned, which is what makes the merge exhaustive."
    },
    {
      path: "domain/src/runtime/llm-evidence",
      reason: "this directory builds the sanitized, bounded packet that is the only page data a language model ever sees, and a field that stops arriving there fails nothing -- the model simply reasons with less",
      remedy: "Write each field by name through `present<T>()` (domain/src/runtime/llm-evidence/present.ts), which omits the ones that are undefined and makes a renamed or deleted field a compile error."
    },
    {
      path: "domain/src/page-evidence",
      reason: "this directory is the contract's own home -- its declaration, its wire reader, and the checked-in captures the producers are measured against",
      remedy: "Write each field by name, so a rename here fails to compile rather than changing what the readers silently accept."
    }
  ],

  // Path prefixes whose source must stay neutral about any single domain: the
  // web-vocabulary rule reads every name declared or read under them and fails
  // on a web or DOM word that is not already baselined.
  //
  // Empty here, which makes the rule inert, and it has to be. That rule exists
  // to keep one domain's vocabulary out of the framework every domain shares.
  // This repository *is* that domain: a selector, an xpath, a browser tab, a
  // click and an iframe are its subject matter, and its whole job is to map
  // them onto Core's neutral contracts. A list of paths here would fail on
  // nearly every file and mean nothing.
  //
  // It is mirrored rather than deleted for two reasons. The rule and its tests
  // are byte-identical across the two repositories, so `pnpm structure:test`
  // here proves the copy Core runs is the copy that was tested; and if this
  // repository ever vendors a package that must stay domain-neutral, the guard
  // is already here and needs one path added. Core lists `packages`.
  domainNeutralPaths: [],

  // Path prefixes exempt from the depth limit because a framework dictates
  // their layout. None here; Core exempts its Next.js app router.
  depthExemptPrefixes: [],

  // Filenames (without extension) and directory names that name nothing.
  bannedBasenames: ["utils", "helpers", "misc", "common", "shared-ui"],
  bannedDirectoryNames: ["utils", "helpers", "misc", "common"],

  // Directory prefixes whose Markdown the docs-links rule checks: every local
  // link must resolve to a tracked file, and every `#fragment` to a heading
  // that still exists. Like contractSpreadPaths, a prefix is configured once it
  // is clean -- the finding does not ratchet, so a listed directory stays
  // resolvable rather than accumulating dead links behind a recorded number.
  //
  // All of docs/ is in, and clean: docs/architecture/ and docs/working/ both.
  // Architecture documents exist to tell the next engineer why a rule is there,
  // and a link is how one hands the reader to that reason, so a moved file or a
  // renamed heading loses the reason silently. Working documents are this
  // repository's agent memory, where a link is the only way one agent's finding
  // reaches the next, and they cross-reference far more heavily -- a plan to its
  // briefs, a brief to its reports, a report to another report's finding -- so
  // they rot faster and cost more when they do.
  //
  // docs/working/ was excluded while it held 15 breakages, all in the week-1
  // plan's tree; they were fixed in x4h and this widened to ["docs"], which is
  // what Core already runs. Their four shapes are worth knowing, because each
  // recurs: a path written as if from docs/working/ by a document already inside
  // archive/; a link to a directory holding no README.md; a link to a document
  // that lives in FluxIQ Core, not here, which must read as a cross-repository
  // reference rather than resolve to a local file that happens to exist; and a
  // fragment spelling an em dash in a heading as a double hyphen, when GitHub's
  // slug leaves one. The record is in
  // docs/working/first-class-data-extraction-plan/reports/x4h-working-doc-links.md.
  //
  // The repository root's own Markdown stays out: AGENTS.md links sideways into
  // the FluxIQ Core checkout, which is not this repository's to resolve.
  docsLinkDirs: ["docs"],

  // References that may appear only in the files an entry allows, for the
  // restricted-references rule (mirrored from Core, where the list is empty
  // because Core owns provider calls).
  //
  // Model providers. This repository never calls a model provider: every LLM
  // call goes through Core's gateway with a key held in Core's Secret Keys.
  // Before this entry the only thing that stopped a provider call here was the
  // Lab's runtime network policy (audit finding 12, extension-core boundary
  // audit); a provider URL written into the extension would type-check, test
  // and build clean. The entry covers provider API hosts, provider SDK module
  // specifiers (in code and in every package.json), and the provider key
  // environment variables of scripts/provider-secret-environment.mjs, read as a
  // property (`process.env.X`, `env["X"]`, a destructured key) or written as a
  // string.
  //
  // `allow` lists exact files, each one a place that legitimately names a key
  // or host today, found by running the rule on the tree. Never allow
  // apps/extension or domain/src: neither has any business naming a provider.
  restrictedReferences: [
    {
      name: "model provider",
      imports: [
        /^openai(\/|$)/, /^@openai\//, /^@anthropic-ai\//, /^@ai-sdk\//, /^ai(\/|$)/,
        /^langchain(\/|$)/, /^@langchain\//, /^@google\/generative-ai(\/|$)/, /^@google\/genai(\/|$)/,
        /^@google-cloud\/vertexai(\/|$)/, /^@mistralai\//, /^groq-sdk(\/|$)/, /^cohere-ai(\/|$)/,
        /^ollama(\/|$)/, /^deepseek/i, /^@deepseek/i, /^together-ai(\/|$)/, /^@openrouter\//,
        /^openrouter/i, /^@aws-sdk\/client-bedrock/, /^@azure\/openai(\/|$)/, /^replicate(\/|$)/,
        /^@huggingface\//, /^@fireworks-ai\//, /^llamaindex(\/|$)/
      ],
      strings: [
        /api\.deepseek\.com/i, /api\.openai\.com/i, /api\.anthropic\.com/i, /openrouter\.ai/i,
        /generativelanguage\.googleapis\.com/i, /aiplatform\.googleapis\.com/i, /api\.mistral\.ai/i,
        /api\.groq\.com/i, /api\.together\.(xyz|ai)/i, /api\.x\.ai/i, /api\.cohere\.(ai|com)/i,
        /api\.fireworks\.ai/i, /api\.perplexity\.ai/i, /bedrock-runtime/i, /openai\.azure\.com/i,
        /api-inference\.huggingface\.co/i, /router\.huggingface\.co/i, /api\.replicate\.com/i,
        PROVIDER_KEY_NAME
      ],
      names: [
        PROVIDER_KEY_NAME
      ],
      allow: [
        // The provider-key strip list: the names every Lab child process and
        // build environment is stripped of, so the extension never inherits one.
        "scripts/provider-secret-environment.mjs",
        // The Lab's key-install path into Core's Secret Keys. The runner reads
        // the operator's selected-provider key once (process environment, then .env,
        // then .env.local) and types it into Core's Secret Keys UI, after which
        // only Core holds it and only Core calls the provider.
        "packages/test-runner/src/live-llm/provider-credential.ts",
        "packages/test-runner/src/secret-keys-ui.ts",
        "scripts/setup-demo-llm-key.mjs",
        // The interactive driver's allowlist of secret environment names it
        // may type into a field -- how an operator's key reaches Core's Secret
        // Keys form without ever being written into a request.
        "packages/test-runner/src/interactive-session.ts",
        // The pair launcher reports whether a live run from the pair would
        // find its key, by source and never by value.
        "scripts/lab/pair/provider-key.mjs",
        // Provider credential names only, shared by the launcher's source probe;
        // HTTP adapters and key custody remain in Core.
        "scripts/lab/provider/defaults.mjs",
        // Tests of the files above: they name the key to assert it is read
        // from the right source, carried by name only, and never printed.
        "packages/test-runner/src/live-llm/tests/call-rows.test.ts",
        "packages/test-runner/src/live-llm/tests/canonical-judge-spend.test.ts",
        "packages/test-runner/src/live-llm/tests/core-default-model.test.ts",
        "packages/test-runner/src/live-llm/tests/live-llm-run.test.ts",
        "packages/test-runner/src/live-llm/tests/provider-credential.test.ts",
        "packages/test-runner/src/tests/cli-llm.test.ts",
        "packages/test-runner/src/tests/environment.test.ts",
        "packages/test-runner/src/tests/interactive-session.test.ts",
        "scripts/lab/pair/tests/instructions.test.mjs",
        "scripts/lab/pair/tests/provider-key.test.mjs",
        // Tests the saved-Flow replay's provider-absence check, which names any
        // provider credential set (never its value) so a zero-call replay can
        // refuse to start with one present.
        "packages/test-runner/src/saved-flow-replay/tests/provider-absence.test.ts",
        // The guarded browser's lane network policy admits only the Lab, the
        // panel and the gateway; its test names a provider host to prove a
        // lane's browser can never reach one.
        "packages/test-runner/src/guarded-browser/tests/lane-network-policies.test.ts"
      ],
      reason: "This repository never calls a model provider: every LLM call goes through FluxIQ Core with a key held in Core's Secret Keys, and naming a provider host, SDK or key here is how a direct call starts.",
      remedy: "Ask Core for the model call through the gateway instead; a Lab file that installs a key into Core's Secret Keys belongs in the allow list."
    },
    // The browser's tab API reaches pages only through the tab gate
    // (apps/extension/src/background/tab-gate/), which refuses FluxIQ's own
    // pages -- its web panel and the sign-in routes it serves -- before any
    // message, injected script, screenshot or tab act reaches them. A raw
    // `chrome.tabs.sendMessage`, `chrome.scripting.executeScript`,
    // `chrome.tabs.captureVisibleTab` or tab act anywhere else in the
    // extension would go around it and type-check, test and build clean.
    //
    // The rule reads property names, so it restricts the namespaces themselves:
    // every `.tabs` and `.scripting` access (and `{ tabs }` destructured) in the
    // extension's source outside the gate fails. Reads go through the gate's
    // `tabReads()`, which exposes only get, query and the change events. Type
    // positions (`chrome.tabs.Tab`) are qualified names, not accesses, and are
    // not read. The mirrored engine has no per-directory scope for an entry, so
    // everything outside apps/extension/src is allowed by prefix below.
    {
      name: "browser tab API",
      names: [/^tabs$/, /^scripting$/],
      allow: [
        // The gate itself: the one place the raw calls are made.
        "apps/extension/src/background/tab-gate",
        // Not the browser's API: an injected collaborator named `tabs` (the
        // authentication-tab registry), in sign-in files another task owns.
        "apps/extension/src/background/authentication-attempts/session.ts",
        "apps/extension/src/background/connect/pkce/start.ts",
        // Tests that replace one method of a stubbed `chrome.tabs` to steer a
        // browser answer; nothing in a unit test reaches a real page.
        "apps/extension/src/runtime/tests/navigate-action.test.ts",
        "apps/extension/src/runtime/tests/next-page-continuation.test.ts",
        // A destructured `tabs` that is the panel's own tab strip, not the browser's.
        "apps/extension/src/panel/shell/tests/top-bar.test.ts",
        // Outside the extension's shipped source: the Playwright harness and
        // its scripts drive a real browser on purpose, and the other trees
        // never run in the extension.
        "apps/extension/e2e",
        "apps/extension/scripts",
        "apps/product",
        "apps/scenario-lab",
        "domain",
        "packages",
        "scripts"
      ],
      reason: "Every call that reaches a browser tab must pass the tab gate, which refuses FluxIQ's own pages before anything is sent, injected, captured or done there.",
      remedy: "Use the gated call from apps/extension/src/background/tab-gate (sendTabMessage, executeInTab, captureWindow, activateTab, navigateTab, reloadTab, goBackInTab, closeTab, openTab), or tabReads() for get, query and tab events."
    },
    {
      // "FLUXNODES ARE THE ONLY WAY TO USE FLUXIQ CORE PERIOD" (user, 2026-11-30). Mirrors Core's engine-entry
      // entry: no code here names the removed build and run endpoints or the engine's entry methods. Nothing is
      // allowed, and tests are left out of the rule's reading no more than in Core (`tests: false`).
      name: "Core engine entry",
      names: [/^generateFlowBootstrapAdaptation$/, /^runRuntimeSession$/, /^startRuntimeSession$/],
      // Written as pattern literals, which the rule never reads, so this file names no endpoint in a string.
      strings: [
        /(?:^|\/)generate-flow-bootstrap-adaptation(?:$|[/?#])/, /(?:^|\/)cancel-flow-bootstrap(?:$|[/?#])/,
        /(?:^|\/)get-flow-bootstrap-generation-readiness(?:$|[/?#])/, /(?:^|\/)get-flow-bootstrap-failure(?:$|[/?#])/,
        /(?:^|\/)start-runtime-session(?:$|[/?#])/, /(?:^|\/)run-runtime-session(?:$|[/?#])/,
        /(?:^|\/)cancel-runtime-session(?:$|[/?#])/, /(?:^|\/)pause-runtime-session(?:$|[/?#])/,
        /(?:^|\/)resume-runtime-session(?:$|[/?#])/, /(?:^|\/)get-runtime-run-control(?:$|[/?#])/,
        /(?:^|\/)run-project-part(?:$|[/?#])/, /(?:^|\/)replay-policy-against-recording(?:$|[/?#])/,
        /(?:^|\/)run-task-again(?:$|[/?#])/, /(?:^|\/)carry-on-task-attempt(?:$|[/?#])/
      ],
      allow: [],
      tests: false,
      reason: "FluxNodes are the only way into FluxIQ Core's build and run engine (user, 2026-11-30): this repository reaches Core through @fluxiq/sdk and the FluxNode API, and the endpoints that once started, stopped or steered engine work outside a FluxNode are gone.",
      remedy: "Start, resume or stop a FluxNode run through @fluxiq/sdk instead."
    }
  ],

  // Modules that must never reach others through any chain of imports, for the
  // module-reach rule; the same shape as Core's. A `from` entry that names no
  // audited script fails; a `to` entry may name a module not written yet.
  //
  // Trace content never reaches model guidance (trace plan D36). `from` is the
  // text this domain gives a model: its system instructions, its tool
  // definitions, and the catalogue text of its read and next-page nodes. `to`
  // is what reads recorded pages back offline: the domain's offline reads and
  // the test runner's offline trial experiment and snapshot page.
  reachBoundaries: [
    {
      name: "trace-free model guidance",
      from: [
        "domain/src/runtime/llm-evidence/system-instructions/",
        "domain/src/runtime/llm-evidence/tools.ts",
        "domain/src/output-nodes/extract/catalog-text.ts",
        "domain/src/output-nodes/extract-list/catalog-text.ts",
        "domain/src/output-nodes/next-page/catalog-text.ts"
      ],
      to: [
        "domain/src/runtime/offline-reads/",
        "packages/test-runner/src/offline-trial-experiment/",
        "packages/test-runner/src/offline-snapshot-page/"
      ],
      reason: "A recorded trace holds what one site showed during one build. Once it can flow into the text a model reads, that text can start describing a test site, and a Lab pass stops measuring whether FluxIQ generalises",
      remedy: "Keep guidance built from generic words and the current call's own inputs. If a recorded fact must reach the model, pass it as the call's evidence, not through a guidance module's imports."
    }
  ],

  // Every fixed numeric bound under these POSIX prefixes (`*` is one segment) is
  // registered with a class and a reason; see rules/bounds-register.mjs.
  boundsRegister: {
    paths: ["domain/src/", "apps/extension/src/", "packages/*/src/"],
    register: "scripts/structure-audit/bounds-register.json"
  },

  workingDocsDir: "docs/working",
  workingDocsIndexKind: "ext"
};
