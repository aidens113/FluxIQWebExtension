import assert from "node:assert/strict";
import test from "node:test";
import { styleMemo } from "..";

test("styleMemo caches computedStyle, selectorCount, and cachedFieldElement within run and clears on invalidate/exit", () => {
  let styleCalls = 0;
  let queryCalls = 0;
  const view = {
    getComputedStyle: () => {
      styleCalls += 1;
      return { display: "block" } as CSSStyleDeclaration;
    }
  } as unknown as Window;
  const el = { id: "card" } as unknown as Element;

  assert.equal(styleMemo.computedStyle(el, view)?.display, "block");
  assert.equal(styleMemo.computedStyle(el, view)?.display, "block");
  assert.equal(styleCalls, 2, "outside run() no cache is retained");

  styleCalls = 0;
  styleMemo.run(() => {
    styleMemo.computedStyle(el, view);
    styleMemo.computedStyle(el, view);
    styleMemo.computedStyle(el, view);
    assert.equal(styleCalls, 1);

    const c1 = styleMemo.selectorCount(el, "span", () => {
      queryCalls += 1;
      return 3;
    });
    const c2 = styleMemo.selectorCount(el, "span", () => {
      queryCalls += 1;
      return 99;
    });
    assert.equal(c1, 3);
    assert.equal(c2, 3);
    assert.equal(queryCalls, 1);

    styleMemo.invalidate();
    styleMemo.computedStyle(el, view);
    assert.equal(styleCalls, 2, "invalidate clears cached entries mid-run");
  });

  styleMemo.computedStyle(el, view);
  assert.equal(styleCalls, 3, "exiting run() drops active caches");
});
