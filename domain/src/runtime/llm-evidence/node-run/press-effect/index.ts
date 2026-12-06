// What a press, a type or a choice did to the page it found, read from the
// look before it and the look after: which lines changed, walked once
// (`./change/walk.ts`) and said both to the model (`./page-changes.ts`) and to
// the draft as the lines Core reads acts from (`./change/statement.ts`),
// what it did to the pressed control's own choice -- read once
// (`./chosen-state.ts`), said as a sentence (`./choice.ts`) and stated to the
// draft as the control and the way it flipped (`./toggle.ts`) -- whether it
// answered a layer that then went (`./answered-layer.ts`), unless it took what
// that layer offered (`./took-offer.ts`, t1114), or cleared one that
// covered the page (`./cleared-layer.ts`, t787), which item of a
// repeating list it acted on (`./acted-on.ts`, t504), for a press the page
// refused, the line the page answered with (`./notice.ts`), and, for a press
// that changed nothing at all, its own wait and second press
// (`./settled.ts`), never made here for a lasting press or a flipped state
// (`./repeat-press.ts`, t778), which is said to be uncertain instead
// (`./uncertain.ts`), and the sentence that says it had no effect
// (`./no-effect.ts`, t511), naming the control one way (`./press-words.ts`),
// all read from whether the page stayed the same page apart from where it is
// drawn (`./unchanged-page.ts`), which `pageChanged` reads too -- and never crediting a
// press with what the page changes by itself while it is made (`./self-change/`, t1043).

export { webNodeActedOn, webNodeActedOnItem } from "./acted-on";
export { webNodeActedOnCard } from "./acted-on-card";
export { webAnsweredLayer } from "./answered-layer";
export { webPressClearedLayer, type WebPressClearedLayer } from "./cleared-layer";
export { webPressChoice } from "./choice";
export { webPressChosenState, type WebPressChosenState } from "./chosen-state";
export { webNodeNoticedDetail, webNodePageNotice, type WebNodeNoticedDetail } from "./notice";
export { webNodePageChangeStatement, type WebNodePageChangeLine, type WebPressMade } from "./change";
export { webNodePageChanges } from "./page-changes";
export { webPressErrorLayer } from "./error-layer";
export { webPressNoEffect } from "./no-effect";
export { webPressSettled, type WebPressSettled, type WebPressSettleSteps } from "./settled";
export { webPressedControlWords } from "./press-words";
export { webPageUnchanged } from "./unchanged-page";
export { webPageOwnChanges, webPressSelfChangeWatch } from "./self-change";
export { webPressTookOffer } from "./took-offer";
export { webPressToggle } from "./toggle";
export { webPressToggleSignature, type WebPressToggleOutput } from "./toggle-signature";
export { webPressMayRepeat } from "./repeat-press";
export { webPressUncertain } from "./uncertain";
