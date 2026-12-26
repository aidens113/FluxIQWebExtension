// Barrel for this frame's count of what could change a look at it: what lets
// the worker keep a look while the page has not moved (task speed S4).
export { pageChangeCounter } from "./counter";
export {
  clearNoticeLedger,
  ensureNoticeObserver,
  readRecentNotices
} from "./notice-ledger";
export {
  clearActionUrlDiff,
  computeSemanticUrlDiff,
  readActionUrlDiff,
  readLastObservedUrl,
  recordActionUrlStart,
  recordActionUrlTransition
} from "./url-diff";
