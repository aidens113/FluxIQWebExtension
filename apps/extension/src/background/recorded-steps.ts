// Which recording event each recorded step in the panel's log was sent as.
//
// The panel names a step by the `ActivityEntry.id` its log showed. Removing it
// means removing the recording event behind it -- from the offline queue if it
// was never sent, from Core's recording if it was -- and that event is named by
// the recording it belongs to and its `eventId`, which Core keeps on the
// recorded entries as `metadata.eventId` (`runtime/io-bridge.ts` in FluxIQ Core).
//
// It belongs to one recording, as the log it indexes does: every step of the
// recording is held however many there are, and the first step of the next
// recording lets the last one's go. It is held in the worker only: a step shown
// before the worker restarted cannot be removed from here afterwards, and the
// relay says so rather than guessing.

export type RecordedStepRef = {
  readonly recordingId: string;
  readonly eventId: string;
};

export class RecordedStepIndex {
  private readonly steps = new Map<string, RecordedStepRef>();
  private recordingId: string | undefined;

  note(activityId: string, step: RecordedStepRef): void {
    if (step.recordingId !== this.recordingId) {
      this.steps.clear();
      this.recordingId = step.recordingId;
    }
    this.steps.set(activityId, step);
  }

  lookup(activityId: string): RecordedStepRef | undefined {
    return this.steps.get(activityId);
  }

  forget(activityId: string): void {
    this.steps.delete(activityId);
  }
}
