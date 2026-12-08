import type { AddOnCapability } from "./capability";

export type AddOnHelloReply = { ok: true; apiVersion: number; supported: readonly number[]; status: "active"; granted: AddOnCapability[] };
