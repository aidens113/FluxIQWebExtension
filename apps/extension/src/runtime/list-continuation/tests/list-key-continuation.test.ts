import assert from "node:assert/strict";
import test from "node:test";
import type { BrowserActionCommand, BrowserActionResult } from "../../../shared/protocol";
import { listKeyContinuation } from "..";

function readListCommand(commandId: string): BrowserActionCommand {
  return {
    commandId,
    actionType: "web-automation.read_list",
    parameters: { list: "0:list" },
    tabId: 11
  };
}

function readListResult(commandId: string, url: string, key: string, place: string): BrowserActionResult {
  return {
    commandId,
    actionType: "web-automation.read_list",
    status: "succeeded",
    validation: { status: "none", reason: "evidence-only" },
    url,
    data: {
      columns: [{ key: "title" }],
      rows: [{ title: `Row ${place}` }],
      list: { key, place }
    },
    startedAt: 1,
    finishedAt: 2
  };
}

test("next_page continuation preserves Page 1 listKey onto Page 2 when pagination omits search-form params", () => {
  const tabId = 101;
  listKeyContinuation.forget(tabId);
  try {
    const read1 = readListCommand("rl-1");
    listKeyContinuation.noteBefore(tabId, read1);
    const page1 = listKeyContinuation.applyAfter(
      tabId,
      read1,
      readListResult(
        "rl-1",
        "http://auction.test/results?_nkw=kestrel+35&_sacat=0&_from=R40",
        "http://auction.test/results?_nkw=kestrel+35&_from=R40#ul::li",
        "page=1"
      )
    );

    const nextPage: BrowserActionCommand = {
      commandId: "np-1",
      actionType: "web-automation.next_page",
      parameters: { list: "0:list" },
      tabId
    };
    listKeyContinuation.noteBefore(tabId, nextPage);
    listKeyContinuation.applyAfter(tabId, nextPage, {
      commandId: "np-1",
      actionType: "web-automation.next_page",
      status: "succeeded",
      validation: { status: "passed", expected: "moved", actual: "moved" },
      nextPage: { outcome: "moved", by: "next", page: 2 },
      startedAt: 3,
      finishedAt: 4
    });

    const read2 = readListCommand("rl-2");
    listKeyContinuation.noteBefore(tabId, read2);
    const page2 = listKeyContinuation.applyAfter(
      tabId,
      read2,
      readListResult(
        "rl-2",
        "http://auction.test/results?_nkw=kestrel+35&_pgn=2",
        "http://auction.test/results?_nkw=kestrel+35#ul::li",
        "page=2"
      )
    );

    assert.equal(
      (page2.data as { list?: { key?: string } }).list?.key,
      (page1.data as { list?: { key?: string } }).list?.key
    );
  } finally {
    listKeyContinuation.forget(tabId);
  }
});

test("next_page continuation does not merge when query filter changes or after non-pagination click", () => {
  const tabId = 102;
  listKeyContinuation.forget(tabId);
  try {
    const read1 = readListCommand("rl-1");
    listKeyContinuation.noteBefore(tabId, read1);
    listKeyContinuation.applyAfter(
      tabId,
      read1,
      readListResult(
        "rl-1",
        "http://auction.test/results?_nkw=kestrel+35",
        "http://auction.test/results?_nkw=kestrel+35#ul::li",
        "page=1"
      )
    );

    const nextPage: BrowserActionCommand = {
      commandId: "np-1",
      actionType: "web-automation.next_page",
      parameters: { list: "0:list" },
      tabId
    };
    listKeyContinuation.noteBefore(tabId, nextPage);
    listKeyContinuation.applyAfter(tabId, nextPage, {
      commandId: "np-1",
      actionType: "web-automation.next_page",
      status: "succeeded",
      validation: { status: "passed", expected: "moved", actual: "moved" },
      nextPage: { outcome: "moved", by: "next", page: 2 },
      startedAt: 3,
      finishedAt: 4
    });

    const changedFilter = listKeyContinuation.applyAfter(
      tabId,
      readListCommand("rl-2"),
      readListResult(
        "rl-2",
        "http://auction.test/results?_nkw=other+lens&_pgn=2",
        "http://auction.test/results?_nkw=other+lens#ul::li",
        "page=2"
      )
    );
    assert.equal(
      (changedFilter.data as { list?: { key?: string } }).list?.key,
      "http://auction.test/results?_nkw=other+lens#ul::li"
    );

    // Non-pagination interaction (click) clears continuation and prior list key.
    listKeyContinuation.applyAfter(tabId, nextPage, {
      commandId: "np-2",
      actionType: "web-automation.next_page",
      status: "succeeded",
      validation: { status: "passed", expected: "moved", actual: "moved" },
      nextPage: { outcome: "moved", by: "next", page: 2 },
      startedAt: 5,
      finishedAt: 6
    });
    const clickAction: BrowserActionCommand = {
      commandId: "clk-1",
      actionType: "web-automation.click",
      parameters: { target: "0:btn" },
      tabId
    };
    listKeyContinuation.noteBefore(tabId, clickAction);
    const afterClick = listKeyContinuation.applyAfter(
      tabId,
      readListCommand("rl-3"),
      readListResult(
        "rl-3",
        "http://auction.test/results?_nkw=other+lens&_pgn=3",
        "http://auction.test/results?_nkw=other+lens&_from=R40#ul::li",
        "page=3"
      )
    );
    assert.equal(
      (afterClick.data as { list?: { key?: string } }).list?.key,
      "http://auction.test/results?_nkw=other+lens&_from=R40#ul::li"
    );
  } finally {
    listKeyContinuation.forget(tabId);
  }
});
