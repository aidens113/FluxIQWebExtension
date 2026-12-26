import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CAPTCHA_FALSE_FLAG_BUFFER_MS,
  detectCaptchaOrAntiBot
} from "../extension-session.mjs";

function makeFakeClock() {
  let clock = 0;
  return {
    now: () => clock,
    sleep: async (ms) => {
      clock += ms;
    }
  };
}

test("unflagged page returns immediately without waiting", async () => {
  const { now, sleep } = makeFakeClock();
  let calls = 0;
  const result = await detectCaptchaOrAntiBot(null, 1, { url: () => "https://example.com/" }, 200, {
    now,
    sleep,
    probe: async () => {
      calls += 1;
      return { blocked: false, finalUrl: "https://example.com/", pageTitle: "Example", httpStatus: 200 };
    }
  });
  assert.equal(result.blocked, false);
  assert.equal(calls, 1);
  assert.equal(now(), 0);
});

test("flagged page that clears within the 10 s buffer returns unblocked with clearedAfterMs", async () => {
  const { now, sleep } = makeFakeClock();
  let calls = 0;
  const result = await detectCaptchaOrAntiBot(null, 1, { url: () => "https://example.com/" }, 200, {
    now,
    sleep,
    probe: async () => {
      calls += 1;
      if (calls <= 3) {
        return {
          blocked: true,
          source: "extension.pageChallenge",
          reason: "Extension detected captcha (person_only)",
          finalUrl: "https://example.com/",
          pageTitle: "Checking...",
          httpStatus: 200
        };
      }
      return { blocked: false, finalUrl: "https://example.com/", pageTitle: "Catalog", httpStatus: 200 };
    }
  });
  assert.equal(result.blocked, false);
  assert.equal(result.clearedAfterMs, 1_500);
  assert.deepEqual(result.initialBlock, {
    source: "extension.pageChallenge",
    reason: "Extension detected captcha (person_only)"
  });
});

test("flagged page that stays flagged for 10 s stops and marks waitingForHuman", async () => {
  const { now, sleep } = makeFakeClock();
  const result = await detectCaptchaOrAntiBot(null, 1, { url: () => "https://example.com/" }, 403, {
    now,
    sleep,
    probe: async () => ({
      blocked: true,
      source: "lab.antiBotProbe",
      reason: 'title="Just a moment..."',
      finalUrl: "https://example.com/",
      pageTitle: "Just a moment...",
      httpStatus: 403
    })
  });
  assert.equal(result.blocked, true);
  assert.equal(result.waitedMs, CAPTCHA_FALSE_FLAG_BUFFER_MS);
  assert.equal(result.waitingForHuman, true);
});

test("re-poll drops stale initial httpStatus once the page navigates to a new URL", async () => {
  const { now, sleep } = makeFakeClock();
  let currentUrl = "https://example.com/challenge";
  const seenStatuses = [];
  const result = await detectCaptchaOrAntiBot(null, 1, { url: () => currentUrl }, 403, {
    now,
    sleep,
    probe: async (status) => {
      seenStatuses.push(status);
      if (seenStatuses.length === 1) {
        currentUrl = "https://example.com/products";
        return { blocked: true, source: "lab.antiBotProbe", reason: "cf", finalUrl: "https://example.com/challenge", httpStatus: status };
      }
      return { blocked: false, finalUrl: currentUrl, httpStatus: status };
    }
  });
  assert.equal(result.blocked, false);
  assert.deepEqual(seenStatuses, [403, null]);
});

