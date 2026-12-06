export { ActivePage, type ActivePageDeps } from "./active-page";
export { ActiveRecording, type ActiveRecordingDeps } from "./active-recording/index";
export { ActivityLog } from "./activity-log";
export { SessionWrites } from "./session";
export {
  actionTypesFromCapabilities,
  browserStateFromTabs,
  browserStateSnapshotFromTabs,
  describeActiveTabLike,
  unsupportedPageForUrl
} from "./browser-state";
export { ContentAttachment, type ContentAttachmentDeps } from "./content-attachment";
export {
  callCoreProgram,
  fetchCoreRecordings,
  fetchProjectFromCoreSnapshot,
  fetchProjectIdFromCoreSnapshot,
  uploadStateAsset,
  type CoreApiCredentials
} from "./core-api";
export {
  captureMergedTabSnapshot,
  captureSingleFrameSnapshot,
  hasSnapshotFrameViewportOffset,
  isDomSnapshotPayload,
  type DomSnapshotPayload,
  type TabSnapshotTransport
} from "./dom-snapshot";
export {
  captureMergedEnvironmentView,
  hasPendingEnvironmentViewCapture,
  mergeFrameEnvironmentViews,
  waitForPendingEnvironmentViewCaptures,
  type EnvironmentViewCaptureOptions
} from "./environment-view/index";
export { EventSequence } from "./event-sequence";
export { translateFrameElements } from "./frame-geometry";
export {
  gatewayRecordingEventFromPayload,
  recordedInputId,
  recordingEvidencePayload
} from "./gateway-payloads";
export {
  GatewaySession,
  type GatewayMessageSender,
  type GatewaySessionDeps,
  type GatewaySessionHandlers,
  type GatewayStatusFields
} from "./gateway-session";
export { NavigationRecorder } from "./navigation-recorder";
export { PanelProjectAccess, type PanelProjectAccessDeps, type PanelProjectChoice } from "./project/index";
export { extensionOutbox } from "./outbox/index";
export { ScriptedNavigationIntent } from "./scripted-navigation/index";
export { PointerClickFilter } from "./pointer-click-filter";
export { ProjectContext, type ProjectContextDeps } from "./project-context";
export { RecordedEventIntake, type RecordedEventIntakeDeps } from "./recorded-event-intake";
export {
  activityDetail,
  activityLabel,
  clickEventSignature,
  isExecutableRecordedAction,
  isNavigationExplanation,
  shouldRequireStateForEvidence,
  stateScreenshotEventKey,
  stateSnapshotIdFromPayload
} from "./recorded-event";
export { RecordingEvidenceReporter, type RecordingEvidenceDeps } from "./recording-evidence";
export {
  classifyRecordingStartRefusal,
  isRecordingStartRefusalError,
  recordingStartRefusalBlock,
  RecordingStartHandshake,
  type RecordingStartRefusal
} from "./recording-start/index";
export {
  eventSourceId,
  observationSourceId,
  recordingActionChannels,
  recordingEnvironment,
  recordingSources,
  stateSourceId,
  tabSourceId
} from "./recording-manifest";
export {
  RuntimeStatusTracker,
  runtimeActionLabel,
  runtimeConfirmationForActionResult,
  runtimeResultTarget
} from "./runtime-status";
export { ServerCommandChannel, type ServerCommandChannelDeps } from "./server-command-channel";
export { TabRecorder, type KnownActiveTab, type TabRecorderDeps } from "./tab-recorder";
export {
  StateAssetStore,
  type ScreenImageSize,
  type StateAssetStoreDeps,
  type VisualStateSample
} from "./state-assets";
export {
  arrayValue,
  compactObject,
  numberValue,
  objectValue,
  parseJsonBody,
  rectValue,
  stringValue,
  timestampValue
} from "./value-readers";
