import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import {
  OFFLINE_TRACE_FORMAT_VERSION,
  REDACTED_PARAM_SENTINEL,
  buildOfflineTraceBundle,
  serializeDeterministicBundle,
  writeOfflineTraceBundle
} from "../trace-exporter.mjs";
import {
  defaultEvaluateFold,
  tuneRuleWeightsCrossValidated
} from "../rule-weight-tuner.mjs";

const execFileAsync = promisify(execFile);
const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const TUNER_SCRIPT = path.resolve(THIS_DIR, "..", "rule-weight-tuner.mjs");
const CORE_SIMULATOR_PATH = path.resolve(
  THIS_DIR,
  "..",
  "..",
  "..",
  "..",
  "..",
  "FluxIQ_Connections_Experimental",
  "packages",
  "fluxiq",
  "dist",
  "runtime",
  "connections",
  "benchmarks",
  "trace-replay-simulator.js"
);

function makeSampleSession() {
  const secretJwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U";
  const initialView = {
    settled: true,
    context: {
      url: "https://alice:hunter2@shop.example.com/account?q=boots&access_token=tok_live_987&api_key=k_abc&email=alice@example.com#id_token=hash_tok_999",
      authorization: "Bearer secret_bearer_token_12345"
    },
    nodes: [
      {
        ref: "n-search",
        attributes: {
          kind: "input",
          label: "Search for boots, contact alice@example.com or +1 (415) 555-0199",
          cookie: "sid=cookie_value_xyz",
          token: "node_token_secret",
          api_key: "sk-1234567890abcdef123456",
          cvv: "999",
          ssn: "123-45-6789",
          otp: "654321",
          secret: "top_secret_attr",
          href: "https://shop.example.com/user/4111-1111-1111-1111?sig=deadbeef&sort=price"
        },
        actions: ["fill", "click"]
      },
      {
        ref: "n-pass",
        attributes: {
          kind: "input",
          type: "password",
          name: "password",
          value: "superSecretPassword!",
          password: "dupSecretPassword!"
        },
        actions: ["fill"]
      },
      {
        ref: "n-otp",
        attributes: {
          kind: "input",
          autocomplete: "one-time-code",
          value: "482910"
        },
        actions: ["fill"]
      },
      {
        ref: "n-note",
        attributes: {
          kind: "text",
          text: `Order 123456789012 paid with ${secretJwt} password=inlinePass99`
        }
      }
    ]
  };
  const afterView = {
    settled: true,
    context: {
      url: "https://shop.example.com/results?q=boots"
    },
    nodes: [
      {
        ref: "n-list",
        attributes: {
          kind: "table",
          text: "Results for boots"
        },
        actions: ["read_list"]
      }
    ]
  };
  return {
    taskId: "Checkout Search #1",
    environmentId: "web-automation",
    industry: "E-Commerce",
    suite: "Smoke Suite",
    outcome: "achieved",
    startUrl: "https://shop.example.com/search?q=boots&session_id=sess_secret_001",
    goal: "Find boots for bob@example.com with bearer abcdef123456",
    initialView,
    recordings: [
      {
        stepIndex: 0,
        beforeStateSignature: "sig_initial_0001",
        beforeView: initialView,
        action: {
          action: "fill",
          params: {
            target: "n-pass",
            text: "superSecretPassword!",
            authorization: "Bearer param_bearer_999"
          }
        },
        dispatchResult: {
          ok: true,
          data: {
            note: "Sent receipt to carol@example.com",
            cookie: "session=raw_cookie_data",
            rows: [{ sku: "B-100", card: "4111 2222 3333 4444" }]
          }
        },
        afterView
      },
      {
        stepIndex: 1,
        beforeStateSignature: "sig_after_0002",
        beforeView: afterView,
        action: {
          action: "read_list",
          params: { list: "n-list" }
        },
        dispatchResult: {
          ok: true,
          data: { rows: [{ name: "Trail Boot", price: "$99.00" }] }
        },
        afterView
      }
    ]
  };
}

test("trace exporter scrubs PII/secrets across URLs, attrs, params, text, and data", () => {
  const bundle = buildOfflineTraceBundle(makeSampleSession());
  const json = serializeDeterministicBundle(bundle);

  assert.equal(bundle.formatVersion, OFFLINE_TRACE_FORMAT_VERSION);
  assert.equal(bundle.industry, "e-commerce");
  assert.equal(bundle.suite, "smoke-suite");
  assert.ok(bundle.redactionCount >= 18, `Expected >= 18 redactions, got ${bundle.redactionCount}`);

  const forbidden = [
    "hunter2",
    "tok_live_987",
    "k_abc",
    "hash_tok_999",
    "secret_bearer_token_12345",
    "alice@example.com",
    "bob@example.com",
    "carol@example.com",
    "415) 555-0199",
    "cookie_value_xyz",
    "node_token_secret",
    "sk-1234567890abcdef123456",
    "top_secret_attr",
    "deadbeef",
    "superSecretPassword!",
    "dupSecretPassword!",
    "482910",
    "123-45-6789",
    "654321",
    "123456789012",
    "inlinePass99",
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9",
    "param_bearer_999",
    "raw_cookie_data",
    "4111 2222 3333 4444",
    "4111-1111-1111-1111",
    "sess_secret_001",
    "access_token=",
    "api_key=",
    "session_id="
  ];
  for (const needle of forbidden) {
    assert.equal(json.includes(needle), false, `Secret or PII leaked into bundle: ${needle}`);
  }

  assert.ok(bundle.initialView.context.url.includes("q=boots"));
  assert.equal(bundle.initialView.context.authorization, REDACTED_PARAM_SENTINEL);
  assert.ok(bundle.startUrl.includes("q=boots"));

  const searchNode = bundle.initialView.nodes.find((n) => n.ref === "n-search");
  assert.equal(searchNode.attributes.cookie, undefined);
  assert.equal(searchNode.attributes.token, undefined);
  assert.equal(searchNode.attributes.api_key, undefined);
  assert.equal(searchNode.attributes.cvv, undefined);
  assert.equal(searchNode.attributes.ssn, undefined);
  assert.equal(searchNode.attributes.otp, undefined);
  assert.equal(searchNode.attributes.secret, undefined);
  assert.ok(searchNode.secret.includes("cookie"));
  assert.ok(searchNode.secret.includes("token"));
  assert.ok(searchNode.secret.includes("api_key"));
  assert.ok(searchNode.attributes.href.includes("sort=price"));

  const passNode = bundle.initialView.nodes.find((n) => n.ref === "n-pass");
  assert.equal(passNode.attributes.value, undefined);
  assert.equal(passNode.attributes.password, undefined);
  assert.ok(passNode.secret.includes("value"));
  assert.ok(passNode.secret.includes("password"));

  const otpNode = bundle.initialView.nodes.find((n) => n.ref === "n-otp");
  assert.equal(otpNode.attributes.value, undefined);
  assert.ok(otpNode.secret.includes("value"));

  const firstTransition = bundle.transitions[0];
  assert.equal(firstTransition.targetRef, "n-pass");
  assert.equal(firstTransition.params.text, REDACTED_PARAM_SENTINEL);
  assert.equal(firstTransition.params.authorization, REDACTED_PARAM_SENTINEL);
  assert.deepEqual(firstTransition.redactedParamKeys, ["authorization", "text"]);
  assert.equal(firstTransition.data.cookie, REDACTED_PARAM_SENTINEL);
});

test("trace exporter output is deterministic and parses with Core trace-replay-simulator", async () => {
  const sessionA = makeSampleSession();
  const sessionB = makeSampleSession();
  const jsonA = serializeDeterministicBundle(buildOfflineTraceBundle(sessionA));
  const jsonB = serializeDeterministicBundle(buildOfflineTraceBundle(sessionB));
  assert.equal(jsonA, jsonB);

  const coreMod = await import(pathToFileURL(CORE_SIMULATOR_PATH).href);
  const parsed = coreMod.parseOfflineTraceBundle(jsonA);
  assert.equal(parsed.formatVersion, 1);
  assert.equal(parsed.taskId, "Checkout Search #1");
  assert.equal(parsed.environmentId, "web-automation");
  assert.equal(parsed.transitions.length, 2);
  assert.equal(parsed.industry, "e-commerce");
  assert.equal(parsed.suite, "smoke-suite");
  assert.equal(typeof parsed.redactionCount, "number");

  const tempDir = await mkdtemp(path.join(os.tmpdir(), "fluxiq-trace-exporter-"));
  try {
    const written = await writeOfflineTraceBundle(buildOfflineTraceBundle(sessionA), tempDir);
    assert.ok(written.filePath.endsWith(path.join("e-commerce", "smoke-suite--checkout-search-1.trace.json")));
    assert.equal(written.bytes, Buffer.byteLength(jsonA, "utf8"));
    const onDisk = await readFile(written.filePath, "utf8");
    assert.equal(onDisk, jsonA);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("trace exporter scrubs opaque-path mailto/data/javascript URLs, email keys, and encoded URLs without false redaction_failed", async () => {
  const session = {
    taskId: "Support for owner@example.com",
    environmentId: "web-automation",
    industry: "fashion",
    suite: "wave8",
    outcome: "achieved",
    startUrl: "mailto:julie@example.com?subject=Help&cc=team@example.com",
    goal: "Contact support@example.com or open mailto:help@example.com",
    initialView: {
      settled: true,
      context: {
        url: "mailto:care@example.com#reply=agent@example.com",
        "ctx@example.com": "yes"
      },
      nodes: [
        {
          ref: "n-mailto",
          attributes: {
            kind: "link",
            href: "mailto:julie@example.com?subject=Order&cc=billing@example.com#sec@example.com",
            altHref: "mailto:a@example.com,b@example.com",
            url: "https://shop.example.com/user/alice%40example.com?bob@example.com=1#carol%40example.com",
            src: "data:text/plain,support@example.com",
            actionUrl: "javascript:send('help@example.com')",
            redirectUrl: "sip:sales@example.com",
            "attr@example.com": "flag",
            attributes: { "nested@example.com": "nested" }
          },
          actions: ["click"]
        },
        {
          ref: "n-whitespace-mailto",
          attributes: { kind: "link", href: "mailto:trailing@example.com " },
          actions: ["click"]
        }
      ]
    },
    transitions: [
      {
        stepIndex: 0,
        action: "click",
        targetRef: "n-mailto",
        params: {
          href: "mailto:param@example.com?subject=Hi",
          "paramKey@example.com": "val"
        },
        ok: true,
        data: { "row@example.com": "mail sent to dest@example.com" }
      }
    ]
  };

  const bundle = buildOfflineTraceBundle(session);
  const serialized = serializeDeterministicBundle(bundle);
  assert.equal(/@example\.com/iu.test(serialized), false, `Expected all emails scrubbed, got: ${serialized}`);
  assert.equal(/julie%40example\.com|bob%40example\.com|carol%40example\.com|alice%40example\.com/iu.test(serialized), false);
  assert.ok(bundle.startUrl.startsWith("mailto:[REDACTED_EMAIL]?subject=Help"));
  assert.ok(bundle.initialView.nodes[0].attributes.href.startsWith("mailto:[REDACTED_EMAIL]?subject=Order"));
  assert.equal(bundle.initialView.nodes[0].attributes.src, "data:text/plain,[REDACTED_EMAIL]");
  assert.equal(bundle.initialView.nodes[0].attributes.actionUrl, "javascript:send('[REDACTED_EMAIL]')");
  assert.equal(bundle.initialView.nodes[0].attributes.redirectUrl, "sip:[REDACTED_EMAIL]");
  assert.equal(bundle.initialView.nodes[0].attributes["[REDACTED_EMAIL]"], "flag");
  assert.equal(bundle.initialView.nodes[0].attributes.attributes["[REDACTED_EMAIL]"], "nested");
  assert.ok(bundle.redactionCount >= 16, `Expected >= 16 redactions, got ${bundle.redactionCount}`);

  // writeOfflineTraceBundle must still fail closed on unredacted secrets/emails passed directly.
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "fluxiq-trace-failclosed-"));
  try {
    await assert.rejects(
      () => writeOfflineTraceBundle({
        ...bundle,
        goal: "Unredacted leak@example.com"
      }, tempDir),
      /trace_exporter\.redaction_failed: Residual email pattern/u
    );
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("trace exporter accepts lab-gateway actions shape and fails closed on invalid inputs", () => {
  const gatewaySummary = {
    taskId: "lab-task-1",
    industry: "travel",
    suite: "real-web",
    instruction: "List flights",
    status: "achieved",
    initialView: { settled: true, nodes: [{ ref: "r1", attributes: { kind: "table" }, actions: ["read_list"] }] },
    actions: [{ seq: 1, action: "read_list", targetRef: "r1", params: { list: "r1" }, ok: true }]
  };
  const bundle = buildOfflineTraceBundle(gatewaySummary);
  assert.equal(bundle.transitions.length, 1);
  assert.equal(bundle.transitions[0].stepIndex, 0);
  assert.match(bundle.transitions[0].beforeStateSignature, /^sha256:[0-9a-f]{64}$/u);

  assert.throws(
    () => buildOfflineTraceBundle({ taskId: "bad", goal: "g", initialView: { nodeCount: 3, sampleNodes: [] } }),
    /missing_full_initial_view/u
  );
  const cyclic = { ref: "c1", attributes: {} };
  cyclic.children = [cyclic];
  assert.throws(
    () => buildOfflineTraceBundle({ taskId: "cyc", goal: "g", initialView: { settled: true, nodes: [cyclic] } }),
    /circular_reference/u
  );
  assert.throws(
    () => buildOfflineTraceBundle({
      taskId: "nan",
      goal: "g",
      initialView: { settled: true, nodes: [{ ref: "n1", attributes: { score: Number.NaN } }] }
    }),
    /non_finite_number/u
  );
});

function makeSyntheticCorpus() {
  const industries = ["ecommerce", "travel", "saas"];
  const bundles = [];
  for (const industry of industries) {
    bundles.push({
      formatVersion: 1,
      taskId: `${industry}-achieved-1`,
      environmentId: "web-automation",
      goal: `extract ${industry}`,
      industry,
      suite: "synth",
      outcome: "achieved",
      initialView: { settled: true, nodes: [] },
      transitions: [
        {
          stepIndex: 0,
          beforeStateSignature: `sig-${industry}-1`,
          action: "read_list",
          params: {},
          ok: true,
          afterView: { settled: true, nodes: [] },
          ruleId: "rule.primary_list",
          expectedRuleId: "rule.primary_list",
          candidates: [
            { ruleId: "rule.primary_list", baseScore: 1.0 },
            { ruleId: "rule.noisy_banner", baseScore: 1.05 }
          ]
        }
      ]
    });
    bundles.push({
      formatVersion: 1,
      taskId: `${industry}-failed-1`,
      environmentId: "web-automation",
      goal: `paginate ${industry}`,
      industry,
      suite: "synth",
      outcome: "failed",
      initialView: { settled: true, nodes: [] },
      transitions: [
        {
          stepIndex: 0,
          beforeStateSignature: `sig-${industry}-2`,
          action: "click",
          params: {},
          ok: false,
          afterView: { settled: true, nodes: [] },
          winnerRuleId: "rule.noisy_banner",
          winnerBaseScore: 1.05,
          runnerUpRuleId: "rule.primary_list",
          runnerUpBaseScore: 1.0,
          expectedRuleId: "rule.primary_list"
        }
      ]
    });
  }
  return bundles;
}

test("rule-weight tuner improves LOIO cross-validated margin within safe bounds", () => {
  const bundles = makeSyntheticCorpus();
  const initialWeights = { "rule.primary_list": 1.0, "rule.noisy_banner": 1.0 };
  const result = tuneRuleWeightsCrossValidated({
    bundles,
    initialWeights,
    evaluateFold: defaultEvaluateFold,
    options: { minMultiplier: 0.6, maxMultiplier: 1.6, l2Lambda: 0.02, targetMargin: 1.2 }
  });

  assert.equal(result.accepted, true);
  assert.ok(result.tunedScore > result.baselineScore, `Expected tunedScore (${result.tunedScore}) > baselineScore (${result.baselineScore})`);
  assert.ok(result.bestWeights["rule.primary_list"] > result.bestWeights["rule.noisy_banner"]);
  assert.ok(result.bestWeights["rule.primary_list"] <= 1.6);
  assert.ok(result.bestWeights["rule.noisy_banner"] >= 0.6);
  assert.equal(result.foldResults.length, 3);
  for (const fold of result.foldResults) {
    assert.ok(fold.marginDelta > 0);
    assert.ok(fold.passRateDelta >= 0);
    assert.equal(fold.tuned.lastingViolations, 0);
  }
});

test("rule-weight tuner rejects overfitting pass-rate regression and lasting safety violations", () => {
  const bundles = [
    { taskId: "a1", industry: "alpha", transitions: [] },
    { taskId: "b1", industry: "beta", transitions: [] },
    { taskId: "c1", industry: "gamma", transitions: [] }
  ];

  const overfitResult = tuneRuleWeightsCrossValidated({
    bundles,
    initialWeights: { "rule.special": 1.0 },
    options: { stepSizes: [0.25], maxEpochs: 1 },
    evaluateFold: (weights, _foldBundles, ctx) => {
      const w = weights["rule.special"];
      if (ctx.phase === "train") {
        return { passRate: 1.0, lastingViolations: 0, meanMargin: (w - 1.0) * 2.0 };
      }
      if (ctx.heldOutIndustry === "gamma" && w > 1.0) {
        return { passRate: 0.5, lastingViolations: 0, meanMargin: 1.0 };
      }
      return { passRate: 1.0, lastingViolations: 0, meanMargin: (w - 1.0) * 2.0 };
    }
  });
  assert.equal(overfitResult.accepted, false);
  assert.deepEqual(overfitResult.bestWeights, { "rule.special": 1.0 });
  assert.ok(overfitResult.rejectedUpdates.some((u) => u.reason === "validation_pass_rate_regression"));

  const safetyResult = tuneRuleWeightsCrossValidated({
    bundles,
    initialWeights: { "rule.risky": 1.0 },
    options: { stepSizes: [0.25], maxEpochs: 1 },
    evaluateFold: (weights, _foldBundles, ctx) => {
      const w = weights["rule.risky"];
      return {
        passRate: 1.0,
        lastingViolations: ctx.phase === "validation" && ctx.heldOutIndustry === "beta" && w > 1.0 ? 1 : 0,
        meanMargin: w - 1.0
      };
    }
  });
  assert.equal(safetyResult.accepted, false);
  assert.deepEqual(safetyResult.bestWeights, { "rule.risky": 1.0 });
  assert.ok(safetyResult.rejectedUpdates.some((u) => u.reason === "lasting_safety_violation"));

  const singleIndustry = tuneRuleWeightsCrossValidated({
    bundles: [{ taskId: "only", industry: "solo", transitions: [] }],
    initialWeights: { "rule.only": 1.0 },
    evaluateFold: () => ({ passRate: 1.0, lastingViolations: 0, meanMargin: 0.2 })
  });
  assert.equal(singleIndustry.accepted, false);
  assert.ok(singleIndustry.rejectedUpdates.some((u) => u.reason === "insufficient_industries"));
});

test("rule-weight tuner CLI runs offline against exported replay-corpus directory", async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "fluxiq-tuner-cli-"));
  try {
    for (const bundle of makeSyntheticCorpus()) {
      await writeOfflineTraceBundle(bundle, tempDir);
    }
    const { stdout } = await execFileAsync(process.execPath, [
      TUNER_SCRIPT,
      "--corpus",
      tempDir,
      "--min-multiplier",
      "0.6",
      "--max-multiplier",
      "1.6",
      "--l2",
      "0.02"
    ]);
    const report = JSON.parse(stdout);
    assert.equal(report.accepted, true);
    assert.equal(report.foldResults.length, 3);
    assert.ok(report.tunedScore > report.baselineScore);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});
