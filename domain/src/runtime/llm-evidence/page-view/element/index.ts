// What the page view says about one element, piece by piece: whether it gets a
// line and as what, its kind word, its words, its state tokens and where it is
// on the page. Exported for the readers that word an element as the view does
// (a control's state, a press's effect, what a call acted on).

export { attributeValue } from "./attribute-value";
export { webLlmAuthoredName, type WebLlmLabelsShown } from "./authored-name";
export { undoubledWords } from "./doubling";
export { webLlmGroupToken } from "./group-token";
export { webLlmIconHints } from "./icon-hints";
export { webLlmElementKind } from "./kind";
export { meaningfulWords } from "./meaningful";
export { normalisedWords } from "./normalised";
export { quotedWords } from "./quoted";
export { webLlmReadableWords } from "./readable-words";
export { webLlmRepeatFolds } from "./repeat-fold";
export { webLlmStateTokens } from "./state-tokens";
export { webLlmViewTraits, type WebLlmLineRole, type WebLlmViewTraits } from "./traits";
export { webLlmElementWhere, type WebLlmElementWhere } from "./where";
export { webLlmElementWords } from "./words";
