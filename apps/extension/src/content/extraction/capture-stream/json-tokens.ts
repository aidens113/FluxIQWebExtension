/** Incremental JSON escaping and iterative containers avoid whole-record stringify and recursion limits. */
export function* captureJsonTokens(value: unknown): Generator<string> {
  type Step = { kind: "value"; value: unknown } | { kind: "array"; value: unknown[]; index: number } | { kind: "object"; value: Record<string, unknown>; keys: string[]; index: number };
  const pending: Step[] = [{ kind: "value", value }];
  while (pending.length) {
    const step = pending.pop()!;
    if (step.kind === "array") {
      if (step.index === step.value.length) { 
        yield "]"; 
        continue; 
      }
      if (step.index > 0) yield ",";
      pending.push({ ...step, index: step.index + 1 }, { kind: "value", value: step.value[step.index] });
      continue;
    }
    if (step.kind === "object") {
      if (step.index === step.keys.length) { 
        yield "}"; 
        continue; 
      }
      if (step.index > 0) yield ",";
      const key = step.keys[step.index]!;
      yield* stringTokens(key);
      yield ":";
      pending.push({ ...step, index: step.index + 1 }, { kind: "value", value: step.value[key] });
      continue;
    }
    const current = step.value;
    if (current === null || typeof current === "boolean") { 
      yield String(current); 
      continue; 
    }
    if (typeof current === "number" && Number.isFinite(current)) { 
      yield String(current); 
      continue; 
    }
    if (typeof current === "string") { 
      yield* stringTokens(current); 
      continue; 
    }
    if (Array.isArray(current)) { 
      yield "["; 
      pending.push({ kind: "array", value: current, index: 0 }); 
      continue; 
    }
    if (typeof current === "object" && current !== null) { 
      yield "{"; 
      pending.push({ kind: "object", value: current as Record<string, unknown>, keys: Object.keys(current), index: 0 }); 
      continue; 
    }
    throw new Error("source.invalid_serialization");
  }
}

function* stringTokens(value: string): Generator<string> {
  yield '"';
  for (let offset = 0; offset < value.length;) {
    let end = Math.min(value.length, offset + 4_096);
    const last = value.charCodeAt(end - 1), next = value.charCodeAt(end);
    if (end < value.length && last >= 0xd800 && last <= 0xdbff && next >= 0xdc00 && next <= 0xdfff) end -= 1;
    yield JSON.stringify(value.slice(offset, end)).slice(1, -1);
    offset = end;
  }
  yield '"';
}
