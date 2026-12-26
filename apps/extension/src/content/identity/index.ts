// Element identity Class B page-level signals: accessible name, label, implicit
// role, normalized text, structural context (form, landmark, table/list, dialog,
// record row), icon/SVG drawing digest, and bounded text.
//
// Scoring, vetoing, and target resolution moved to Core (`defineEnvironment`);
// the page captures EnvironmentNodes and acts directly by ref.

export { accessibleNameFor, authoredNameAttribute } from "./accessible-name";
export { boundedText } from "./bounded-text";
export { elementDrawing, elementIconMeaning } from "./drawing";
export { normalizedText } from "./normalized-text";
export { elementContext, landmarkRole } from "./context";
export { implicitRole } from "./implicit-role";
export { associatedLabel, labelText } from "./label";
export { agreesWithRecordedDialog, dialogName } from "./dialog";
export { carriesOwnContent, ownRun } from "./own-run";
export { agreesWithRecordedRecord, isRecordElement, recordIdentity, repeatedRowOf, rowHoldsValues, sitsInRepeatedRow } from "./record";
export { stableNameText } from "./stable-name";

export type { RecordIdentity } from "./record";
