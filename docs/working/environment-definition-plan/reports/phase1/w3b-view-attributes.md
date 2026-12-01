# W3b view attributes report

## Outcome
Done. The model view renders only attributes the definition opts in (`showToModel`, `modelFormat`) plus actions; `resolve` refuses an action a node does not offer.

## What changed and why
Signatures (all under `FLUX/src/runtime/environment-nodes/view/`):
- `renderEnvironmentView(view, ids, options: { attributes: EnvironmentNodeAttributes; tokenAllowance? })`.
- `new EnvironmentViewSession({ attributes, tokenAllowance? })`: attributes are a **constructor** option (the table is fixed per session); `update(view, ids)` is unchanged, `showMore` uses the same table.
- `resolve(id, lookup, action?)`: with `action`, a shown node not listing it fails with `environment.action_not_offered`, message e.g. `Node n1 does not offer "erase". It offers: type, tap.` (or `It offers no actions.`). Gone / unknown / not-shown checks run first.
- `EnvironmentNodeShown = { id; ref; attributes: EnvironmentNodeAttributeMap (every non-secret attribute); actions: readonly string[] }`.

Line: `[id]`, shown attributes (declared order of the table, present, `showToModel: true`, not in node `secret`), then ` · ` and actions joined by `, ` if any. No shown attributes but actions: `[n1] · open, close`.
Something to show = a shown attribute or an action. Folding/nesting unchanged. Run shape (decision) = shown attribute names + actions + child shapes (values are not part of the shape).

File map: new `format-attribute-value.ts`, `shown-attributes.ts`; rewritten `shown`, `has-content`, `line-text`, `entry`, `build-entries`; edited `layout`, `render`, `session`; tests `support` (TEST_ATTRIBUTES), `render`, `session`, `build-entries`. `index.ts` unchanged.

## Value formatting (decision)
| value | `named` | `value` | `quoted` |
|---|---|---|---|
| string | `name="JSON-escaped"` | raw, line breaks -> one space | `"JSON-escaped"` |
| number / boolean | `name=3` | `3` | `3` (no quotes) |
| list / map / box | `name=` compact JSON | compact JSON | compact JSON |

## Commands run and observed results
1. `pnpm.cmd exec vitest run src/runtime/environment-nodes/view` -> 3 files, 25 tests passed.
2. `pnpm.cmd --filter fluxiq check` -> failed (exit 2) with errors only in `identity/**` (e.g. `identity/match/tests/indexed.test.ts(47,113)`, `identity/record/tests/record.test.ts(7,66)`, `identity/score/tests/score.test.ts`, `identity/tests/kiosk-identity.ts(5,3)` and `(22,5)`: old `EnvironmentNodeIdentity`/`role`/`value` shapes; W2b is fixing). I also ran `tsc --noEmit` filtering out `identity/`: no other lines, so none in `view/`.
3. `node scripts/structure-audit.mjs` -> `structure-audit: passed (591 warning(s), 1747 baselined)`; no baseline change.
4. `grep -rniwE "page|site|url|dom|selector|click|browser|tab|scroll|element|xpath" view/` -> no output.

## Not verified
Collapse tuning on real-size views; the run shape ignoring values may merge rows a definition wants distinguished by a shown value (not needed by any test).

## Open questions
None blocking. Formatting choices in the table above are mine; change if the lead prefers quoted numbers.
