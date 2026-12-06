export type TabForgetListener = (tabId?: number) => void;

const listeners = new Set<TabForgetListener>();

/** Registers per-tab state cleanup to run whenever `forgetAutomationTab` forgets a tab or all tabs. */
export function onTabForgotten(listener: TabForgetListener): void {
  listeners.add(listener);
}

/** Invokes every registered tab cleanup listener. */
export function notifyTabForgotten(tabId?: number): void {
  for (const listener of listeners) listener(tabId);
}
