import { ADD_ON_API_VERSION } from "./api-version";
import { addOnStorage } from "./storage";
import { refuse, type AddOnRefusal } from "./refusal";
import type { AddOnHelloReply } from "./hello-reply";
import type { AddOnHello } from "./parse-add-on-message";

/**
 * An unknown add-on becomes `pending` and is told `consent_required`; nothing opens for the person.
 * A known one has its description refreshed; asking for more than was granted leaves it active for
 * what it has, with the extra capabilities up for consent.
 */
export async function handleHello(addOnId: string, hello: AddOnHello): Promise<AddOnHelloReply | AddOnRefusal> {
  return addOnStorage.update((records) => {
    const known = records.find((r) => r.addOnId === addOnId);
    if (known?.status === "revoked") return refuse("revoked");
    if (known) {
      known.name = hello.name;
      known.publisher = hello.publisher;
      known.version = hello.version;
      known.apiVersion = hello.apiVersion;
      known.requested = hello.capabilities;
      known.deadlineMs = hello.deadlineMs;
      if (known.status === "active") {
        return { ok: true as const, apiVersion: ADD_ON_API_VERSION, supported: [ADD_ON_API_VERSION], status: "active" as const, granted: known.granted };
      }
      return refuse("consent_required");
    }
    records.push({
      addOnId,
      name: hello.name,
      publisher: hello.publisher,
      version: hello.version,
      apiVersion: hello.apiVersion,
      requested: hello.capabilities,
      granted: [],
      status: "pending",
      order: records.reduce((top, r) => Math.max(top, r.order), 0) + 1,
      deadlineMs: hello.deadlineMs,
      firstSeenAt: Date.now(),
      decidedAt: null
    });
    return refuse("consent_required");
  });
}
