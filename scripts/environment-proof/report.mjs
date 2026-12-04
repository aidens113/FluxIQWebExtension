// The proof's result, as the tables and lists a person reads.

import { tally } from "./check/account.mjs";

const table = (head, rows) => [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((row) => `| ${row.join(" | ")} |`)].join("\n");
const places = (accounted) => Object.entries(tally(accounted)).map(([place, count]) => `${count} ${place}`).join(", ");

/** @param {readonly { page: string, capture: object, proof: object }[]} pages */
export function proofReport(pages) {
  return [
    "Coverage (texts are the capture's text nodes; authored words are aria-label, alt, title, placeholder, aria-description, aria-valuetext and what a field holds)",
    table(["page", "texts", "authored words", "controls"], pages.map(({ page, proof }) => [page, places(proof.account.texts), places(proof.account.authored), places(proof.account.controls)])),
    "Size (characters; estimated tokens by Core's UTF-8 bytes / 3; neither is a provider's count)",
    table(
      ["page", "whole view", "first view", "recorded all.txt", "recorded first5.txt", "whole against all.txt", "runs collapsed"],
      pages.map(({ page, proof: { sizes, runs } }) => [page, sized(sizes.whole), sized(sizes.first), sized(sizes.all), sized(sizes.first5), percent(sizes.whole.coreEstimate, sizes.all.coreEstimate), runs.length])
    ),
    "Where the whole view's characters go",
    table(["page", "lines", "indents", "ids", "actions", "words, kinds, links and states"], pages.map(({ page, proof: { spent } }) => [page, spent.lines, spent.indents, spent.ids, spent.actions, spent.rest])),
    "Identity (one page's ids: shared by two nodes, changed when the page is reported again, changed in another run under the same key)",
    table(["page", "nodes", "shared", "changed again", "changed in another run", "ms to name it again"], pages.map(({ page, proof: { identity } }) => [page, identity.nodes, identity.shared, identity.changedAgain, identity.changedInAnotherRun, identity.again])),
    "Request (the view in a packed and projected decision and judgement, with instructions and a person's words made of every value the page hides)",
    table(
      ["page", "hidden values written into the instructions", "view lines missing", "view as first rendered", "requests the projection changed", "withheld marks added", "instructions whole", "person's words whole"],
      pages.map(({ page, proof: { request } }) => [page, request.hiddenWords, request.missingLines.length, yes(request.sameAsFirstView), request.changed, request.withheld, yes(request.instructions), yes(request.person)])
    ),
    "Left out by the capture itself, so proven nowhere here: elements not drawn, and frames it could not read",
    table(["page", "elements not drawn", "frames not read"], pages.map(({ page, capture }) => [page, capture.coverage.hiddenElements, capture.coverage.inaccessibleFrames])),
    ...pages.flatMap(({ page, proof }) => notShown(page, proof)),
    ...pages.flatMap(({ page, proof }) => overAllowance(page, proof))
  ].join("\n\n");
}

/** Every text, word or control that is neither on a line nor in a run `core.show_more` answers. */
export function missingFrom({ account }) {
  return [...account.texts, ...account.authored, ...account.controls].filter((one) => one.place === "missing");
}

function notShown(page, proof) {
  const listed = [...proof.account.texts, ...proof.account.authored, ...proof.account.controls].filter((one) => !["shown", "in a collapsed run", "an option of its select"].includes(one.place));
  if (listed.length === 0) return [];
  const line = (one) => `- ${one.place}: ${one.element.tag} ${one.element.handle} ${one.words === undefined ? JSON.stringify(one.element.attributes).slice(0, 120) : `${one.source ?? "text"} ${JSON.stringify(one.words)}`}${one.why ? ` (${one.why})` : ""}`;
  return [`Not shown on ${page}:\n${listed.map(line).join("\n")}`];
}

function overAllowance(page, { sizes, allowance, runs }) {
  if (runs.length === 0) return [];
  const listed = runs.map((run) => `- ${run.kind ?? "text"} ${run.shown} of ${run.total}`).join("\n");
  const over = sizes.first.coreEstimate > allowance ? `, over the allowance of ${allowance} with every run it found collapsed` : "";
  return [`Collapsed on ${page}: ${sizes.first.coreEstimate} estimated tokens${over}\n${listed}`];
}

const sized = ({ characters, coreEstimate }) => `${characters} / ${coreEstimate}`;
const yes = (held) => (held ? "yes" : "no");
const percent = (value, of) => `${Math.round((value / of) * 100)}%`;
