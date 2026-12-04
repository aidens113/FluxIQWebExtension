// One recorded page, built, named, rendered by Core, accounted for and packed into a request.

import { accountFor } from "./check/account.mjs";
import { checkIdentity } from "./check/identity.mjs";
import { checkRequest } from "./check/request.mjs";
import { sizeOf, spentOn } from "./measure/sizes.mjs";
import { buildView } from "./node-tree/build-view.mjs";

/** The whole view, with no run collapsed. */
const UNLIMITED = Number.MAX_SAFE_INTEGER;
/** Any key of Core's length: the ids are compared with each other, never read. */
const KEY = new Uint8Array(32).fill(11);

/**
 * @param {object} core what `loadCore` gives
 * @param {object} capture one `capture.json`
 * @param {Readonly<Record<string, string>>} recorded the recorded renderings, by name
 */
export async function provePage(core, capture, recorded) {
  const { webEnvironment: environment } = core;
  const built = buildView(capture, { environment, isSensitiveFieldSignature: core.isSensitiveFieldSignature });
  const checked = core.checkEnvironmentView(environment, built.view);
  if (!checked.ok) throw new Error(`The view breaks the definition: ${JSON.stringify(checked.issues.slice(0, 5))}`);
  core.environmentViewSchema.parse(JSON.parse(JSON.stringify(built.view)));
  const ids = new core.EnvironmentNodeIds(core.environmentNodeRules(environment), KEY).assign(built.view);
  const whole = core.renderEnvironmentView(built.view, ids, { attributes: environment.attributes, tokenAllowance: UNLIMITED });
  const session = new core.EnvironmentViewSession({ attributes: environment.attributes, identity: environment.identity });
  const first = session.update(built.view, ids);
  const more = first.runs.map((run) => {
    const range = session.showMore({ run: run.id, startIndex: run.shown.endIndexExclusive, endIndexExclusive: run.total });
    if (!range.ok) throw new Error(`The rest of ${run.id} cannot be read: ${range.code}`);
    return range.text;
  });
  const size = (text) => sizeOf(text, core.estimateTokensFromBytes);
  return {
    built,
    texts: { whole: whole.text, first: first.text },
    account: accountFor({ ...built, ids, text: first.text, more, screened: core.screenedEnvironmentViewText }),
    identity: checkIdentity(core, built.view, KEY),
    request: await checkRequest(core, built.view, first.text),
    runs: first.runs.map((run) => ({ kind: run.nodes[0].attributes.kind, total: run.total, shown: run.shown.endIndexExclusive })),
    allowance: first.allowanceEstimatedTokens,
    sizes: { whole: size(whole.text), first: size(first.text), ...Object.fromEntries(Object.entries(recorded).map(([name, text]) => [name, size(text)])) },
    spent: spentOn(whole.text)
  };
}
