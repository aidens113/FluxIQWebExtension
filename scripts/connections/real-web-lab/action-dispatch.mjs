import { performance } from "node:perf_hooks";
import { ACTION_DISPATCH_TIMEOUT_MS } from "./cli.mjs";
import {
  captureViewFromExtension,
  detectCaptchaOrAntiBot,
  waitForContentScriptPing,
  waitForRealPageSettle
} from "./extension-session.mjs";
import { findNodeLabel } from "./metrics.mjs";

const VIEW_CHANGING_ACTIONS = new Set(["click", "type", "keypress", "next_page", "select"]);

export async function dispatchActionViaExtension(extSession, tabId, page, req, seq, lastView) {
  if (req.action === "navigate") {
    const url = typeof req.params?.url === "string" ? req.params.url : undefined;
    if (!url) return { ok: false, error: "navigate requires params.url" };
    try {
      const resp = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20_000 });
      await waitForRealPageSettle(page);
      const ping = await waitForContentScriptPing(extSession, tabId, 6_000);
      if (!ping.ok) return { ok: false, error: `Content script unavailable after navigate: ${ping.error}` };
      const antiBot = await detectCaptchaOrAntiBot(extSession, tabId, page, resp?.status() ?? null);
      if (antiBot.blocked) return { ok: false, error: `captcha_blocked: ${antiBot.reason}`, captchaBlocked: antiBot };
      const view = await captureViewFromExtension(extSession, tabId);
      return { ok: true, view };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }
  if (req.action === "back") {
    try {
      await page.goBack({ waitUntil: "domcontentloaded", timeout: 15_000 });
      await waitForRealPageSettle(page);
      const ping = await waitForContentScriptPing(extSession, tabId, 6_000);
      if (!ping.ok) return { ok: false, error: `Content script unavailable after back: ${ping.error}` };
      const view = await captureViewFromExtension(extSession, tabId);
      return { ok: true, view };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  const parameters = { ...(req.params ?? {}) };
  const resolvedRef =
    req.targetRef ??
    (typeof parameters.target === "string" ? parameters.target : undefined) ??
    (typeof parameters.list === "string" ? parameters.list : undefined) ??
    (typeof parameters.control === "string" ? parameters.control : undefined);

  if (resolvedRef) {
    if (req.action === "read_list" || req.action === "next_page") {
      if (typeof parameters.list !== "string") parameters.list = resolvedRef;
    } else if (typeof parameters.target !== "string") {
      parameters.target = resolvedRef;
    }
  }

  const actionPayload = {
    commandId: `real-web-lab-${String(seq)}-${req.action}`,
    actionType: `web-automation.${req.action}`,
    frameId: 0,
    ...(resolvedRef ? { target: { ref: resolvedRef } } : {}),
    parameters,
    timeoutMs: ACTION_DISPATCH_TIMEOUT_MS
  };

  const urlBefore = page.url();
  let navigated = false;
  const onFrameNavigated = (frame) => {
    if (frame === page.mainFrame()) navigated = true;
  };
  page.on("framenavigated", onFrameNavigated);

  try {
    let reply;
    try {
      reply = await extSession.sendToTab(tabId, {
        type: "executeAction",
        frameId: 0,
        action: actionPayload
      });
    } catch (err) {
      // Handle cross-document navigation tearing down the frame while a click/submit triggered navigation.
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("message channel closed") || msg.includes("Receiving end does not exist") || msg.includes("frame was detached")) {
        await waitForRealPageSettle(page);
        const ping = await waitForContentScriptPing(extSession, tabId, 6_000);
        if (ping.ok) {
          const antiBot = await detectCaptchaOrAntiBot(extSession, tabId, page, null);
          if (antiBot.blocked) return { ok: false, error: `captcha_blocked: ${antiBot.reason}`, captchaBlocked: antiBot };
          const view = await captureViewFromExtension(extSession, tabId);
          return { ok: true, view, recoveredFromNavigation: true };
        }
      }
      return { ok: false, error: msg };
    }

    if (!reply || typeof reply !== "object") {
      return { ok: false, error: `Malformed executeAction reply: ${JSON.stringify(reply)}` };
    }
    const rawOk = reply.status === "succeeded";
    const benignHoverNoReveal = !rawOk && req.action === "hover" && reply.failure?.code === "web.validation.output_not_observed";
    const ok = rawOk || benignHoverNoReveal;
    let view = reply.view;
    let postActionViewCaptureError;

    if (ok && VIEW_CHANGING_ACTIONS.has(req.action)) {
      const readyState = await page.evaluate(() => document.readyState).catch(() => "loading");
      const currentUrl = page.url();
      const urlChanged = currentUrl !== urlBefore;
      const viewUrlMismatch = Boolean(view?.context?.url && view.context.url !== currentUrl);
      const needsRefresh =
        navigated ||
        urlChanged ||
        !view ||
        viewUrlMismatch ||
        readyState !== "complete" ||
        req.action === "next_page" ||
        (req.action === "type" && parameters.submit === true && !view);

      if (needsRefresh) {
        // Never return a stale pre-navigation reply.view once a refresh is required.
        view = undefined;
        await waitForRealPageSettle(page);
        const ping = await waitForContentScriptPing(extSession, tabId, 6_000);
        if (ping.ok) {
          const antiBot = await detectCaptchaOrAntiBot(extSession, tabId, page, null);
          if (antiBot.blocked) {
            return { ok: false, error: `captcha_blocked: ${antiBot.reason}`, captchaBlocked: antiBot };
          }
          try {
            view = await captureViewFromExtension(extSession, tabId);
          } catch (err) {
            postActionViewCaptureError = err instanceof Error ? err.message : String(err);
            console.warn(`[real-web-lab] Post-action view capture failed for ${req.action}: ${postActionViewCaptureError}`);
          }
        } else {
          postActionViewCaptureError = `Content script ping failed after ${req.action}: ${ping.error}`;
        }
      }
    } else if (!view && ok) {
      // Pure read-only inspection (`read`) does not mutate the page; reuse lastView when available.
      if (req.action === "read" && lastView) {
        view = lastView;
      } else {
        const ping = await waitForContentScriptPing(extSession, tabId, 4_000);
        if (ping.ok) {
          try {
            view = await captureViewFromExtension(extSession, tabId);
          } catch (err) {
            postActionViewCaptureError = err instanceof Error ? err.message : String(err);
            console.warn(`[real-web-lab] Post-action view capture failed for ${req.action}: ${postActionViewCaptureError}`);
          }
        } else {
          postActionViewCaptureError = `Content script ping failed after ${req.action}: ${ping.error}`;
        }
      }
    }

    const errorText = ok && !benignHoverNoReveal
      ? undefined
      : (reply.failure?.message ??
          reply.failure?.actual ??
          reply.validation?.actual ??
          reply.message ??
          `Action status: ${String(reply.status)}`);
    return {
      ok,
      ...(view ? { view } : {}),
      ...(postActionViewCaptureError ? { postActionViewCaptureError } : {}),
      ...(reply.data !== undefined ? { data: reply.data } : {}),
      ...(benignHoverNoReveal ? { note: errorText, noRevealObserved: true } : errorText ? { error: errorText } : {}),
      rawStatus: reply.status,
      ...(reply.failure?.code ? { failureCode: reply.failure.code } : {}),
      ...(reply.extraction ? { extractionSummary: reply.extraction } : {})
    };
  } finally {
    page.off("framenavigated", onFrameNavigated);
  }
}

export function buildActiveSessionController({ task, extSession, page, tabId, tracker }) {
  return {
    getView: async () => {
      const view = await captureViewFromExtension(extSession, tabId);
      tracker.lastView = view;
      tracker.viewsCaptured += 1;
      return view;
    },
    dispatch: async (req) => {
      tracker.actionSeq += 1;
      const seq = tracker.actionSeq;
      const t0 = performance.now();
      const targetLabel = findNodeLabel(tracker.lastView, req.targetRef);
      const res = await dispatchActionViaExtension(extSession, tabId, page, req, seq, tracker.lastView);
      const durationMs = Number((performance.now() - t0).toFixed(2));
      console.error(
        `    [${task.id}] step#${seq} action=${req.action} ref=${req.targetRef ?? "(none)"} label=${JSON.stringify(targetLabel ?? "")} params=${JSON.stringify(req.params ?? {})} -> ok=${res.ok} ${durationMs}ms${res.error ? ` err=${res.error.slice(0, 120)}` : ""}${Array.isArray(res.data?.rows) ? ` rows=${res.data.rows.length}` : ""}`
      );
      if (res.view) tracker.lastView = res.view;
      if (res.data !== undefined) tracker.dataPayloads.push(res.data);
      if (res.captchaBlocked) tracker.captchaMidRun = res.captchaBlocked;
      tracker.actionsDispatched.push({
        seq,
        action: req.action,
        safety: req.safety,
        ...(req.targetRef ? { targetRef: req.targetRef } : {}),
        ...(targetLabel ? { targetLabel } : {}),
        params: req.params,
        ok: res.ok,
        durationMs,
        ...(res.rawStatus ? { rawStatus: res.rawStatus } : {}),
        ...(res.failureCode ? { failureCode: res.failureCode } : {}),
        ...(res.error ? { error: res.error } : {}),
        ...(res.postActionViewCaptureError ? { postActionViewCaptureError: res.postActionViewCaptureError } : {}),
        ...(Array.isArray(res.data?.rows) ? { rowsCount: res.data.rows.length, more: res.data.coverage?.more } : {}),
        ...(res.recoveredFromNavigation ? { recoveredFromNavigation: true } : {})
      });
      return res;
    }
  };
}
