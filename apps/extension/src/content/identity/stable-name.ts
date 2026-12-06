// Pure helper extracting the unchanged portion of a content-named control's text runs.

import { isSensitiveFormControl } from "../element-traits";
import { accessibleNameFor } from "./accessible-name";
import { normalizedText } from "./normalized-text";

/** Text runs a control's name may be read in. */
const MAX_RUNS = 8;
/** Nodes walked for text runs. */
const MAX_NODES = 64;
/** Minimum letter count required in the kept stable portion. */
const MIN_STABLE_LETTERS = 3;

const TEXT_NODE = 3;
const ELEMENT_NODE = 1;

/**
 * Extracts the stable portion of `recordedName` when `element` is named by its
 * content runs and exactly one run changed; returns `undefined` otherwise.
 */
export function stableNameText(recordedName: string, element: Element): string | undefined {
  const recorded = normalizedText(recordedName);
  if (!recorded) return undefined;
  const runs = textRuns(element);
  if (!runs || runs.length < 2) return undefined;
  if (accessibleNameFor(element) !== normalizedText(runs.join(""))) return undefined;
  const readings = new Set<string>();
  for (let index = 0; index < runs.length; index += 1) {
    const stable = keptAround(recorded, runs, index);
    if (stable) readings.add(stable);
  }
  const [stable] = readings;
  return readings.size === 1 ? stable : undefined;
}

function keptAround(recorded: string, runs: readonly string[], index: number): string | undefined {
  const before = normalizedText(runs.slice(0, index).join("")) ?? "";
  const after = normalizedText(runs.slice(index + 1).join("")) ?? "";
  const now = normalizedText(runs[index]);
  if (before.length + after.length >= recorded.length) return undefined;
  if (!recorded.startsWith(before) || !recorded.endsWith(after)) return undefined;
  const then = recorded.slice(before.length, recorded.length - after.length).trim();
  if (!then || then === now) return undefined;
  const stable = normalizedText([before, after].filter(Boolean).join(" "));
  return stable && letters(stable) >= MIN_STABLE_LETTERS ? stable : undefined;
}

function textRuns(element: Element): string[] | undefined {
  const runs: string[] = [];
  let leading = "";
  const pending: Node[] = childrenInReverse(element);
  let budget = MAX_NODES;
  for (let node = pending.pop(); node; node = pending.pop()) {
    budget -= 1;
    if (budget < 0) return undefined;
    if (node.nodeType === TEXT_NODE) {
      const value = node.nodeValue ?? "";
      if (/\S/u.test(value)) {
        runs.push(leading + value);
        leading = "";
      } else if (runs.length) runs[runs.length - 1] += value;
      else leading += value;
      if (runs.length > MAX_RUNS) return undefined;
      continue;
    }
    if (node.nodeType !== ELEMENT_NODE) continue;
    if (isSensitiveFormControl(node as Element)) return undefined;
    pending.push(...childrenInReverse(node));
  }
  return runs;
}

function childrenInReverse(node: Node): Node[] {
  return [...node.childNodes].reverse();
}

function letters(value: string): number {
  return value.match(/\p{L}/gu)?.length ?? 0;
}
