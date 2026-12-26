// Reading a pager for a read that pages: see `pager-reading.ts`; which page is
// current, `current-page.ts`; where a control leads, `page-address.ts`; the
// controls a page draws as plain elements, `drawn-control.ts`.
export { currentPageNumber, followingPageControl, isDisabled, readPager } from "./pager-reading";
export type { PagerReading } from "./pager-reading";
export { leadsToThisPage, linkAddress, sameDocument } from "./page-address";
export { cachedIncrementalDrawnControls, pageDrawnControls } from "./drawn-control";
export {
  cachedIncrementalControls,
  collectLevelControls,
  currentShadowHostAncestors,
  isHiddenControl,
  numberedControls,
  outsideRunPredicate,
  withShadowHostAncestors,
  type NumberedRun
} from "./control-scan";
export {
  FORWARD_LABEL,
  PAGER_NEXT_LABEL,
  STEP_BACK_LABEL,
  controlLabelSource,
  hasFastDrawnPagerLabel,
  isBarePageForward,
  isMarkedCurrentControl,
  isMorePageLink,
  isPageNumberArrow,
  paginationKindForLabel,
  type PaginationControlKind
} from "./label";
