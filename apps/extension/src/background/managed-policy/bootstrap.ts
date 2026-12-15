// Coordinates Chrome Enterprise managed-policy auto-enrolment on service-worker
// startup and on `chrome.storage.onChanged` (`areaName === "managed"`), ensuring
// single-flight execution, digest-based idempotency across restarts, and clean
// settings/clientId persistence without ever storing plaintext tickets.

import type { FluxIQSettings } from "../../shared/protocol";
import { readManagedPolicy, type ManagedPolicy, type ManagedPolicyReadResult } from "./parse-policy";
import { chromeManagedDigestStorage, computeTicketDigest, type ManagedDigestStorage } from "./ticket-digest";

export type ManagedPolicyEnrolmentTarget = {
  readonly connectWithTicket: (ticket: string) => Promise<void>;
};

export type ManagedPolicyLiveTarget = ManagedPolicyEnrolmentTarget & {
  readonly currentClientId: () => Promise<string> | string;
  readonly applySettings: (settings: FluxIQSettings) => Promise<void> | void;
  readonly rebuildForClientId: () => Promise<ManagedPolicyEnrolmentTarget>;
};

export type PreparedManagedEnrolment = {
  readonly policy: ManagedPolicy;
  readonly digest: string;
  readonly settings: FluxIQSettings;
};

export type ManagedPolicySyncResult =
  | { readonly enrolled: false; readonly reason: "unavailable" | "empty_or_invalid" | "already_consumed" }
  | { readonly enrolled: true; readonly digest: string };

export type ManagedPolicyBootstrapDeps = {
  readonly readManaged?: () => Promise<ManagedPolicyReadResult>;
  readonly digestStorage?: ManagedDigestStorage;
  readonly computeDigest?: (ticket: string) => Promise<string>;
  readonly readSettings: () => Promise<FluxIQSettings>;
  readonly writeSettings: (settings: FluxIQSettings) => Promise<void>;
  readonly writeClientId: (clientId: string) => Promise<void>;
  readonly noteAutoConnect?: () => Promise<void>;
};

type StorageChangedSource = {
  readonly addListener?: (listener: (changes: Record<string, unknown>, areaName: string) => void) => void;
};

/** Registers a top-level `chrome.storage.onChanged` listener filtered to `areaName === "managed"`. */
export function attachManagedPolicyChangeListener(
  onManagedChange: () => void,
  source?: StorageChangedSource
): boolean {
  const target = source ?? (globalThis as { chrome?: { storage?: { onChanged?: StorageChangedSource } } }).chrome?.storage?.onChanged;
  if (typeof target?.addListener !== "function") return false;
  target.addListener((_changes, areaName) => {
    if (areaName === "managed") onManagedChange();
  });
  return true;
}

/** Serializes managed-policy reads, persistence, and enrolment triggers across startup and policy updates. */
export class ManagedPolicyBootstrap {
  private readonly readManaged: () => Promise<ManagedPolicyReadResult>;
  private readonly digestStorage: ManagedDigestStorage;
  private readonly computeDigest: (ticket: string) => Promise<string>;
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly deps: ManagedPolicyBootstrapDeps) {
    this.readManaged = deps.readManaged ?? (() => readManagedPolicy());
    this.digestStorage = deps.digestStorage ?? chromeManagedDigestStorage();
    this.computeDigest = deps.computeDigest ?? computeTicketDigest;
  }

  /**
   * Reads managed policy before `FluxIQConnection` is built and persists settings
   * and optional `clientId` when an unconsumed enrolment ticket is present.
   */
  async prepareStartup(): Promise<PreparedManagedEnrolment | undefined> {
    const candidate = await this.readUnconsumedPolicy();
    if (!candidate) return undefined;
    const settings = await this.persistPolicy(candidate.policy);
    return { policy: candidate.policy, digest: candidate.digest, settings };
  }

  /**
   * Marks a prepared startup ticket digest consumed and starts the enrolment
   * connection inside the serialized queue so `onChanged` cannot race.
   */
  commitPreparedStartup(
    prepared: PreparedManagedEnrolment,
    target: ManagedPolicyEnrolmentTarget
  ): Promise<boolean> {
    return this.enqueue(async () => {
      if ((await this.digestStorage.read()) === prepared.digest) return false;
      await this.deps.noteAutoConnect?.();
      await this.digestStorage.write(prepared.digest);
      await target.connectWithTicket(prepared.policy.enrolmentTicket);
      return true;
    });
  }

  /**
   * Evaluates the current managed policy and enrols if an unconsumed ticket is
   * present, updating settings and rebuilding the connection when `clientId` changes.
   */
  sync(target: ManagedPolicyLiveTarget): Promise<ManagedPolicySyncResult> {
    return this.enqueue(async () => {
      const reading = await this.readManaged();
      if (reading.status !== "ready") {
        return { enrolled: false, reason: reading.status };
      }
      const digest = await this.computeDigest(reading.policy.enrolmentTicket);
      if ((await this.digestStorage.read()) === digest) {
        return { enrolled: false, reason: "already_consumed" };
      }
      const nextSettings = await this.persistPolicy(reading.policy);
      const clientIdChanged = reading.policy.clientId !== undefined && reading.policy.clientId !== (await target.currentClientId());
      if (clientIdChanged) {
        // Persist the digest before rebuilding so `prepareStartup` inside `rebuildForClientId` stays idempotent.
        await this.digestStorage.write(digest);
        const rebuilt = await target.rebuildForClientId();
        await this.deps.noteAutoConnect?.();
        await rebuilt.connectWithTicket(reading.policy.enrolmentTicket);
        return { enrolled: true, digest };
      }
      await target.applySettings(nextSettings);
      await this.deps.noteAutoConnect?.();
      await this.digestStorage.write(digest);
      await target.connectWithTicket(reading.policy.enrolmentTicket);
      return { enrolled: true, digest };
    });
  }

  private async readUnconsumedPolicy(): Promise<{ readonly policy: ManagedPolicy; readonly digest: string } | undefined> {
    const reading = await this.readManaged();
    if (reading.status !== "ready") return undefined;
    const digest = await this.computeDigest(reading.policy.enrolmentTicket);
    if ((await this.digestStorage.read()) === digest) return undefined;
    return { policy: reading.policy, digest };
  }

  private async persistPolicy(policy: ManagedPolicy): Promise<FluxIQSettings> {
    const current = await this.deps.readSettings();
    const next: FluxIQSettings = {
      ...current,
      gatewayUrl: policy.gatewayUrl,
      coreApiUrl: policy.coreApiUrl,
      autoReconnect: policy.autoReconnect
    };
    await this.deps.writeSettings(next);
    if (policy.clientId !== undefined) {
      await this.deps.writeClientId(policy.clientId);
    }
    return next;
  }

  private enqueue<T>(work: () => Promise<T>): Promise<T> {
    const turn = this.queue.then(work, work);
    this.queue = turn.then(() => undefined, () => undefined);
    return turn;
  }
}
