// Deterministic semantic/stem fallback matching for `<select>` and ARIA
// combobox/listbox options. Verifies human-phrased sort/filter labels match a
// strict unique option while preserving fail-closed `OPTION_NOT_OFFERED` on
// quoted literals, pure numeric mismatches, opposite directions, and ties.

import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { WEB_AUTOMATION_FAILURE_CODES } from "@fluxiq-web-extension/domain/client";
import type { BrowserActionCommand, BrowserActionResult, BrowserActionValidation } from "../../../../types";
import type { ContentActionDependencies } from "../../../types";

class FakeSelectElement {}
class FakeInputElement {}

async function installPlatform(t: TestContext) {
  const scope = globalThis as unknown as Record<string, unknown>;
  const before = { HTMLSelectElement: scope.HTMLSelectElement, HTMLInputElement: scope.HTMLInputElement };
  scope.HTMLSelectElement = FakeSelectElement;
  scope.HTMLInputElement = FakeInputElement;
  t.after(() => Object.assign(scope, before));
  return (await import("../../../select")).selectAction;
}

type FakeOption = { value: string; index: number; label: string; textContent: string; matches: () => boolean };

function fakeSelect(pairs: ReadonlyArray<readonly [string, string]>) {
  const options: FakeOption[] = pairs.map(([value, words], index) => ({ value, index, label: "", textContent: words, matches: () => false }));
  const select = Object.assign(Object.create(FakeSelectElement.prototype as object) as object, {
    tagName: "SELECT",
    options,
    value: options[0]?.value ?? "",
    getAttribute: () => null,
    focus: () => undefined
  }) as { value: string };
  Object.defineProperty(select, "selectedIndex", { set(index: number) { select.value = options[index]?.value ?? ""; } });
  return select as unknown as Element & { value: string };
}

type Reported = { validation: BrowserActionValidation; failureCode: string | undefined };

function dependencies(element: Element, reported: Reported[]): ContentActionDependencies {
  const provided: Partial<ContentActionDependencies> = {
    resolveTarget: () => ({ element, resolution: {} as ReturnType<ContentActionDependencies["resolveTarget"]>["resolution"] }),
    checkActionability: () => ({ actionable: true, point: { x: 4, y: 4 }, detail: "open" }) as ReturnType<ContentActionDependencies["checkActionability"]>,
    describeElement: () => ({}) as ReturnType<ContentActionDependencies["describeElement"]>,
    captureSnapshot: () => ({}) as ReturnType<ContentActionDependencies["captureSnapshot"]>,
    dispatchInputEvents: () => undefined,
    success: (action: BrowserActionCommand, startedAt: number, _message: string, validation: BrowserActionValidation, _evidence?: unknown, failureCode?: string): BrowserActionResult => {
      reported.push({ validation, failureCode });
      return { commandId: action.commandId, actionType: action.actionType, status: validation.status === "passed" ? "succeeded" : "failed", validation, startedAt, finishedAt: startedAt };
    }
  };
  return new Proxy(provided as ContentActionDependencies, {
    get(target, property: string | symbol) {
      const found = (target as unknown as Record<string | symbol, unknown>)[property];
      if (found !== undefined || typeof property === "symbol") return found;
      throw new Error(`the verb reached for ${property}, which this test does not provide`);
    }
  });
}

function fakeAriaCombobox(pairs: ReadonlyArray<readonly [string, string]>) {
  let opened = false;
  let selectedLabel = pairs[0]?.[1] ?? "";
  let selectedValue = pairs[0]?.[0] ?? "";
  const optionEls = pairs.map(([value, label]) => ({
    tagName: "LI",
    isConnected: true,
    textContent: label,
    getAttribute: (name: string) => {
      if (name === "role") return "option";
      if (name === "data-value") return value;
      if (name === "aria-selected") return String(selectedValue === value);
      return null;
    },
    hasAttribute: () => false,
    click: () => {
      selectedValue = value;
      selectedLabel = label;
      opened = false;
    }
  }));
  const listbox = {
    tagName: "UL",
    getAttribute: (name: string) => (name === "role" ? "listbox" : null),
    hasAttribute: () => false,
    querySelectorAll: (sel: string) => (sel === '[role="option"]' ? optionEls : [])
  };
  const fakeDoc = {
    getElementById: (id: string) => (id === "sort-lb" && opened ? listbox : null),
    querySelectorAll: (sel: string) => (sel === '[role="listbox"]' && opened ? [listbox] : [])
  };
  const combobox = {
    tagName: "BUTTON",
    isConnected: true,
    ownerDocument: fakeDoc,
    get textContent() { return selectedLabel; },
    getAttribute: (name: string) => (name === "role" ? "combobox" : name === "aria-controls" ? "sort-lb" : null),
    hasAttribute: () => false,
    focus: () => undefined,
    click: () => { opened = true; }
  } as unknown as Element;
  return {
    combobox,
    getSelectedValue: () => selectedValue,
    getSelectedLabel: () => selectedLabel
  };
}

const byLabel = (label: string): BrowserActionCommand => ({ commandId: "c-label", actionType: "web.dom.select", option: { by: "label", label } });
const byValue = (value: string): BrowserActionCommand => ({ commandId: "c-value", actionType: "web.dom.select", value });

test('"Most Popular" matches <option value="popularity">Popularity</option> (data.gov case)', async (t) => {
  const selectAction = await installPlatform(t);
  const select = fakeSelect([["relevance", "Relevance"], ["popularity", "Popularity"], ["metadata_modified", "Last Modified"]]);
  const reported: Reported[] = [];
  const result = await selectAction(byLabel("Most Popular"), dependencies(select, reported), 0);
  assert.equal(result.status, "succeeded", JSON.stringify(reported));
  assert.equal(select.value, "popularity");

  const selectByVal = fakeSelect([["relevance", "Relevance"], ["popularity", "Popularity"], ["metadata_modified", "Last Modified"]]);
  const valResult = await selectAction(byValue("Most Popular"), dependencies(selectByVal, []), 0);
  assert.equal(valResult.status, "succeeded");
  assert.equal(selectByVal.value, "popularity");
});

test('"Price: Low to High" matches punctuation variants, "Lowest Price", and "Price: Ascending", never opposite direction', async (t) => {
  const selectAction = await installPlatform(t);

  const commaVariant = fakeSelect([["featured", "Featured"], ["price_asc", "Price, low to high"], ["price_desc", "Price, high to low"]]);
  assert.equal((await selectAction(byLabel("Price: Low to High"), dependencies(commaVariant, []), 0)).status, "succeeded");
  assert.equal(commaVariant.value, "price_asc");

  const lowestVariant = fakeSelect([["featured", "Featured"], ["low", "Lowest Price"], ["high", "Highest Price"]]);
  assert.equal((await selectAction(byLabel("Price: Low to High"), dependencies(lowestVariant, []), 0)).status, "succeeded");
  assert.equal(lowestVariant.value, "low");

  const ascVariant = fakeSelect([["featured", "Featured"], ["asc", "Price: Ascending"], ["desc", "Price: Descending"]]);
  assert.equal((await selectAction(byLabel("Price: Low to High"), dependencies(ascVariant, []), 0)).status, "succeeded");
  assert.equal(ascVariant.value, "asc");

  const oppositeOnly = fakeSelect([["featured", "Featured"], ["price_desc", "Price: High to Low"], ["high", "Highest Price"]]);
  const reported: Reported[] = [];
  const failed = await selectAction(byLabel("Price: Low to High"), dependencies(oppositeOnly, reported), 0);
  assert.equal(failed.status, "failed");
  assert.equal(reported[0]?.failureCode, WEB_AUTOMATION_FAILURE_CODES.OPTION_NOT_OFFERED);
  assert.equal(oppositeOnly.value, "featured");
});

test('"Newest first" matches "Newest" and "Date: New to Old", never "Oldest" or "Date: Old to New"', async (t) => {
  const selectAction = await installPlatform(t);

  const simple = fakeSelect([["rel", "Relevance"], ["new", "Newest"], ["old", "Oldest"]]);
  assert.equal((await selectAction(byLabel("Newest first"), dependencies(simple, []), 0)).status, "succeeded");
  assert.equal(simple.value, "new");

  const dateRange = fakeSelect([["rel", "Relevance"], ["date_desc", "Date: New to Old"], ["date_asc", "Date: Old to New"]]);
  assert.equal((await selectAction(byLabel("Newest first"), dependencies(dateRange, []), 0)).status, "succeeded");
  assert.equal(dateRange.value, "date_desc");

  const oldestOnly = fakeSelect([["rel", "Relevance"], ["old", "Oldest"], ["date_asc", "Date: Old to New"]]);
  const reported: Reported[] = [];
  const failed = await selectAction(byLabel("Newest first"), dependencies(oldestOnly, reported), 0);
  assert.equal(failed.status, "failed");
  assert.equal(reported[0]?.failureCode, WEB_AUTOMATION_FAILURE_CODES.OPTION_NOT_OFFERED);
  assert.equal(oldestOnly.value, "rel");
});

test("canonical sort synonyms match uniquely (relevance/relevant, rating/rated, featured/recommended)", async (t) => {
  const selectAction = await installPlatform(t);

  const select = fakeSelect([
    ["rec", "Recommended"],
    ["rel", "Relevant"],
    ["rat_desc", "Rating: High to Low"],
    ["rat_asc", "Rating: Low to High"]
  ]);
  assert.equal((await selectAction(byLabel("Featured"), dependencies(select, []), 0)).status, "succeeded");
  assert.equal(select.value, "rec");

  assert.equal((await selectAction(byLabel("Sort by Relevance"), dependencies(select, []), 0)).status, "succeeded");
  assert.equal(select.value, "rel");

  assert.equal((await selectAction(byLabel("Highest Rated"), dependencies(select, []), 0)).status, "succeeded");
  assert.equal(select.value, "rat_desc");
});

test("ambiguous ties, quoted literals, pure numeric mismatches, and unrelated options fail closed with OPTION_NOT_OFFERED", async (t) => {
  const selectAction = await installPlatform(t);

  const tieSelect = fakeSelect([["rel", "Relevance"], ["asc", "Price: Low to High"], ["desc", "Price: High to Low"]]);
  const tieReported: Reported[] = [];
  const tieResult = await selectAction(byLabel("Price"), dependencies(tieSelect, tieReported), 0);
  assert.equal(tieResult.status, "failed");
  assert.equal(tieReported[0]?.failureCode, WEB_AUTOMATION_FAILURE_CODES.OPTION_NOT_OFFERED);
  assert.equal(tieSelect.value, "rel");

  const multiDateSelect = fakeSelect([["rel", "Relevance"], ["added", "Date Added: New to Old"], ["released", "Release Date: New to Old"]]);
  const multiDateReported: Reported[] = [];
  const multiDateResult = await selectAction(byLabel("Newest first"), dependencies(multiDateSelect, multiDateReported), 0);
  assert.equal(multiDateResult.status, "failed");
  assert.equal(multiDateReported[0]?.failureCode, WEB_AUTOMATION_FAILURE_CODES.OPTION_NOT_OFFERED);

  const qtySelect = fakeSelect([["1", "1"], ["2", "2"], ["3", "3"]]);
  const quotedReported: Reported[] = [];
  const quotedResult = await selectAction(byValue('"2"'), dependencies(qtySelect, quotedReported), 0);
  assert.equal(quotedResult.status, "failed");
  assert.equal(quotedReported[0]?.failureCode, WEB_AUTOMATION_FAILURE_CODES.OPTION_NOT_OFFERED);
  assert.equal(qtySelect.value, "1");

  const quotedWordSelect = fakeSelect([["rel", "Relevance"], ["pop", "Popularity"]]);
  const quotedWordReported: Reported[] = [];
  const quotedWordResult = await selectAction(byLabel('"Most Popular"'), dependencies(quotedWordSelect, quotedWordReported), 0);
  assert.equal(quotedWordResult.status, "failed");
  assert.equal(quotedWordReported[0]?.failureCode, WEB_AUTOMATION_FAILURE_CODES.OPTION_NOT_OFFERED);

  const unrelatedSelect = fakeSelect([["r", "Red"], ["g", "Green"]]);
  const unrelatedReported: Reported[] = [];
  const unrelatedResult = await selectAction(byLabel("Blue"), dependencies(unrelatedSelect, unrelatedReported), 0);
  assert.equal(unrelatedResult.status, "failed");
  assert.equal(unrelatedReported[0]?.failureCode, WEB_AUTOMATION_FAILURE_CODES.OPTION_NOT_OFFERED);
  assert.equal(unrelatedSelect.value, "r");
});

test("selectAriaOption uses the same semantic/stem fallback and direction safety", async (t) => {
  const selectAction = await installPlatform(t);

  const popCombo = fakeAriaCombobox([["rel", "Relevance"], ["pop", "Popularity"], ["new", "Newest"]]);
  const popReported: Reported[] = [];
  const popResult = await selectAction(byLabel("Most Popular"), dependencies(popCombo.combobox, popReported), 0);
  assert.equal(popResult.status, "succeeded", JSON.stringify(popReported));
  assert.equal(popCombo.getSelectedValue(), "pop");

  const priceCombo = fakeAriaCombobox([["feat", "Featured"], ["low", "Lowest Price"], ["high", "Highest Price"]]);
  const priceResult = await selectAction(byLabel("Price: Low to High"), dependencies(priceCombo.combobox, []), 0);
  assert.equal(priceResult.status, "succeeded");
  assert.equal(priceCombo.getSelectedValue(), "low");

  const wrongDirCombo = fakeAriaCombobox([["feat", "Featured"], ["high", "Price: High to Low"]]);
  const wrongDirReported: Reported[] = [];
  const wrongDirResult = await selectAction(byLabel("Price: Low to High"), dependencies(wrongDirCombo.combobox, wrongDirReported), 0);
  assert.equal(wrongDirResult.status, "failed");
  assert.equal(wrongDirReported[0]?.failureCode, WEB_AUTOMATION_FAILURE_CODES.OPTION_NOT_OFFERED);
  assert.equal(wrongDirCombo.getSelectedValue(), "feat");
});

test("machine-formatted option.value tokens (underscore, hyphen, camelCase) match uniquely when labels fail", async (t) => {
  const selectAction = await installPlatform(t);

  const magento = fakeSelect([
    ["magento2_prod_products_relevance", "Default"],
    ["magento2_prod_products_price_default_asc", "€ ↑"],
    ["magento2_prod_products_price_default_desc", "€ ↓"]
  ]);
  assert.equal((await selectAction(byLabel("Price: Low to High"), dependencies(magento, []), 0)).status, "succeeded");
  assert.equal(magento.value, "magento2_prod_products_price_default_asc");

  const tie = fakeSelect([
    ["magento2_prod_products_relevance", "Default"],
    ["magento2_prod_products_price_default_asc", "€ ↑"],
    ["magento2_prod_products_price_default_desc", "€ ↓"]
  ]);
  const tieReported: Reported[] = [];
  assert.equal((await selectAction(byLabel("Price"), dependencies(tie, tieReported), 0)).status, "failed");
  assert.equal(tieReported[0]?.failureCode, WEB_AUTOMATION_FAILURE_CODES.OPTION_NOT_OFFERED);

  const camel = fakeSelect([
    ["sortByFeatured", "Featured"],
    ["sortByPriceAsc", "Low"],
    ["sortByPriceDesc", "High"]
  ]);
  assert.equal((await selectAction(byLabel("Price descending"), dependencies(camel, []), 0)).status, "succeeded");
  assert.equal(camel.value, "sortByPriceDesc");

  const combo = fakeAriaCombobox([
    ["magento2_prod_products_relevance", "Default"],
    ["magento2_prod_products_price_default_asc", "€ ↑"],
    ["magento2_prod_products_price_default_desc", "€ ↓"]
  ]);
  assert.equal((await selectAction(byLabel("Price: Low to High"), dependencies(combo.combobox, []), 0)).status, "succeeded");
  assert.equal(combo.getSelectedValue(), "magento2_prod_products_price_default_asc");
});
