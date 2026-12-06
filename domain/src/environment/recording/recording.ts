import type { EnvironmentRecordingMapper } from "@fluxiq/contracts/environment-nodes";
import { WEB_AUTOMATION_EVENTS } from "../../constants";
import {
  mapClickedEvent,
  mapExtractionEvent,
  mapInputChangedEvent,
  mapKeypressEvent,
  mapNavigatedEvent,
  mapScrollEvent,
  mapTabEvent
} from "./map";

export const webEnvironmentRecording: Record<string, EnvironmentRecordingMapper> = {
  [WEB_AUTOMATION_EVENTS.pageNavigated]: mapNavigatedEvent,
  [WEB_AUTOMATION_EVENTS.tabStateChanged]: mapTabEvent,
  [WEB_AUTOMATION_EVENTS.elementClicked]: mapClickedEvent,
  [WEB_AUTOMATION_EVENTS.elementInputChanged]: mapInputChangedEvent,
  [WEB_AUTOMATION_EVENTS.elementChanged]: mapInputChangedEvent,
  [WEB_AUTOMATION_EVENTS.keyboardPressed]: mapKeypressEvent,
  [WEB_AUTOMATION_EVENTS.scrollChanged]: mapScrollEvent,
  [WEB_AUTOMATION_EVENTS.dataExtractionDefined]: mapExtractionEvent
};
