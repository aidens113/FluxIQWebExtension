// Saying so when this domain is about to hand back the answer it already gave.
//
// **The cost of not saying it.** On `run-mulryg6h-ff241a12`, 2026-09-28, three
// of the build's last twelve decisions were `web.output.dom-extract_list`
// answered with 6,149 bytes of evidence that were byte-identical on every one
// of the three, and four more were `web.detect_repeating_structure` answered
// with 206 identical bytes. Seven of the twelve calls that ended the build
// carried no information the model did not already hold, and the model could
// not tell: an answer that repeats looks exactly like a new answer that happens
// to agree. It spent its budget re-asking, the loop exhausted, and no Flow was
// built.
//
// **What this does, and what it deliberately does not.** It compares the
// serialized refusal a call is about to return against the last one this
// build and tool produced. When the two are the same bytes it
// says so on the refusal the model reads -- `repeatedAnswer`, counting from 2 --
// and on the trace row a reader of the run sees, as the reason
// `answered_the_same_again`. It does not refuse the call and it does not end
// the loop: ending a build is Core's own no-progress guard's job, and a domain
// that declined to answer would be refusing the automation's own work. What it
// removes is the silence that made the repetition invisible to both readers.
//
// **The reason is swapped, not added, on a repeat.** A trace row carries one
// `resultReason` and Core's step record carries no room for a second
// (`AS/runtime/flow-bootstrap/evidence-loop-steps.ts`). The cause is not lost:
// the first of a run of identical refusals carries it, every repeat says it is
// a repeat of that, and the full reason stays inside the packet's own `detail`
// where the model reads it.
//
// **A success clears the run.** Two identical refusals with a working call
// between them are still two identical refusals, but the page they describe has
// moved on, so the count starts again rather than accumulating across a build
// that is making progress.
//
// **A new exploration starts from nothing.** The count is what one model was
// told, so it belongs to one conversation with that model -- one Core evidence
// loop -- and not to the Flow. On `run-munnhi5q-4867dabe`, 2026-09-29, the
// build's last detection was refused `nothing_repeats_on_page`; the Flow ran,
// its answer was refuted, and the re-author's first detection, on the page the
// run ended on, came back `answered_the_same_again`, `repeatedAnswer: 2`. The
// re-author's model had heard nothing: the memory had outlived the loop that
// heard it. So the caller says when a loop opens (`startedOver`), and every
// slot of that build is let go. A loop opens where Core's frame marks a call as
// its opening, fresh or continuing (`./node-run/build-state/`, t728); a brief
// run beside others is a build of its own here, by its call scope, so its
// opening lets go of its own slots and no other brief's.
//
// **Held while the build runs** (t1125). Every (build, tool) slot is kept until
// its build's next opening or until Core ends the build (`ended`, told by the
// runtime's `buildEnded`), whichever comes first. Until t1125 the newest 16
// slots across every build were kept (`REMEMBERED_ANSWERS`), so a process
// serving more builds at once forgot a running build's last refusal and missed
// its repeat.
//
// The reason a repeat is filed under is Core's (`AUTOMATION_STUDIO_REPEATED_ANSWER_REASON`),
// because Core reads it back off its trace rows.

import { AUTOMATION_STUDIO_REPEATED_ANSWER_REASON } from "fluxiq/automation";
import type { JsonValue } from "fluxiq/core";
import type { WebLlmEvidenceToolExecution } from "./capture";
import { webNodeSlotOfEndedBuild, type WebNodeEndedBuild } from "./node-run/build-state";
import {
  rejectionDetail,
  WEB_LLM_TOOL_RESULT_SCHEMA_VERSION,
  type WebLlmToolRejection,
  type WebLlmToolRejectionDetail
} from "./tool-rejection";

export type WebLlmRepeatedRefusals = {
  /**
   * The call's own answer, with the fact that it repeats written on it when it
   * does. Returned unchanged the first time, and for every answer that is not a
   * refusal. `scope` is the build the call was made in (`webNodeBuildSlot`),
   * and the answer is compared with the last one `toolId` gave there.
   */
  answered(scope: string, toolId: string, answer: WebLlmEvidenceToolExecution): WebLlmEvidenceToolExecution;
  /**
   * A new exploration opened in `scope`: nothing its model is told is a repeat
   * of what an earlier exploration's model was told.
   */
  startedOver(scope: string): void;
  /** Core ended `build`: every slot of it, under every brief, is let go (header). */
  ended(build: WebNodeEndedBuild): void;
};

export function createWebLlmRepeatedRefusals(): WebLlmRepeatedRefusals {
  const given = new Map<string, { said: string; times: number }>();
  const slot = (scope: string, toolId: string): string => `${scope}\u0000${toolId}`;
  return {
    answered(scope, toolId, answer) {
      const key = slot(scope, toolId);
      const packet = refusalPacket(answer.evidence);
      if (packet === undefined) {
        // Not a refusal: whatever the call did, it did something, and the next
        // refusal is the first of its run rather than the next of the last.
        given.delete(key);
        return answer;
      }
      const said = JSON.stringify(answer.evidence);
      const before = given.get(key);
      const times = before?.said === said ? before.times + 1 : 1;
      given.set(key, { said, times });
      if (times < 2) return answer;
      // Written onto the packet this call just built rather than rebuilt around
      // it. Nothing else holds a reference to it, and rebuilding would mean
      // restating every member of a result Core reads against an exact key list
      // -- one member too many there is the whole call refused
      // (`capture.ts`, WEB_LLM_EVIDENCE_RESULT_KEYS_CORE_READS).
      packet.detail = repeatedRejectionDetail(packet.detail, times);
      answer.resultReason = AUTOMATION_STUDIO_REPEATED_ANSWER_REASON;
      answer.repeatedAnswer = times;
      return answer;
    },
    startedOver(scope) {
      const opened = slot(scope, "");
      for (const key of [...given.keys()]) if (key.startsWith(opened)) given.delete(key);
    },
    ended(build) {
      for (const key of [...given.keys()]) if (webNodeSlotOfEndedBuild(key, build)) given.delete(key);
    }
  };
}

/**
 * The same refusal, said again, with how many times in a row it has now been
 * the answer.
 *
 * Every member is restated by name rather than spread, which is the rule for
 * every value this directory puts on the wire (`./present.ts`): a field added
 * to the detail and forgotten here would be dropped from exactly the refusals
 * that matter most, and only on the repeat, which is the hardest place to
 * notice it.
 */
export function repeatedRejectionDetail(detail: WebLlmToolRejectionDetail | undefined, repeatedAnswer: number): WebLlmToolRejectionDetail {
  return rejectionDetail({
    reason: detail?.reason ?? AUTOMATION_STUDIO_REPEATED_ANSWER_REASON,
    target: detail?.target,
    instead: detail?.instead,
    missing: detail?.missing,
    requestId: detail?.requestId,
    startLocation: detail?.startLocation,
    groupsSeen: detail?.groupsSeen,
    rowsSeen: detail?.rowsSeen,
    controlsSeen: detail?.controlsSeen,
    recordsRead: detail?.recordsRead,
    itemsSeen: detail?.itemsSeen,
    emptyRecords: detail?.emptyRecords,
    missingFields: detail?.missingFields,
    waitStoppedOn: detail?.waitStoppedOn,
    paginationStop: detail?.paginationStop,
    filtersDropped: detail?.filtersDropped,
    // Left out until `run-mvcwem7d-34689f55`, 2026-10-17: the repeat of a
    // covered press lost the layer's closers, and its next fell back to the
    // wording for a layer with none, which the model read as naming the
    // covered control itself.
    closeWith: detail?.closeWith,
    // The covering layer's own controls (t792), kept for the same reason as its closers.
    layerControls: detail?.layerControls,
    // The site's wait and the tab's return on a press refused for now (t741 C1b): a repeat that
    // dropped them would tell the model less, the second time, about when the same press is worth making.
    retryAfterMs: detail?.retryAfterMs,
    tabReturned: detail?.tabReturned,
    repeatedAnswer
  });
}

/**
 * The refusal a call is answering with, or nothing for an answer that is not
 * one.
 *
 * Judged on the packet's own two declared facts rather than on what built it: a
 * success carries its own schema version, so neither a page packet nor a
 * structure packet can be mistaken for a refusal.
 */
function refusalPacket(evidence: JsonValue): WebLlmToolRejection | undefined {
  if (evidence === null || typeof evidence !== "object" || Array.isArray(evidence)) return undefined;
  const packet = evidence as unknown as WebLlmToolRejection;
  return packet.schemaVersion === WEB_LLM_TOOL_RESULT_SCHEMA_VERSION && packet.ok === false ? packet : undefined;
}
