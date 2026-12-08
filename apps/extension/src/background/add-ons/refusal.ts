import type { AddOnErrorCode } from "./error-code";

export type AddOnRefusal = { ok: false; code: AddOnErrorCode; supported?: readonly number[] };

export function refuse(code: AddOnErrorCode, supported?: readonly number[]): AddOnRefusal {
  return supported ? { ok: false, code, supported } : { ok: false, code };
}
