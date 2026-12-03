# Brief s2 (worker-heavy): finish s-secrets

**Read first:** `_rules.md`, then `s-secrets.md` (its goal, owned paths and acceptance bind you). Worker s was cut off by a login expiry with no report. What it left typechecks clean: contracts `fluxnode/run/request.ts` (`secretInputs` on a resume) with a test; Core `fluxnode/{target-of,run-registry}.ts`, `run-store/{restore,record}.ts`, `secrets/{resume-inputs,secrets-needed,index}.ts`, `act-scope/request-identity.ts`; SDK `client/{build-run-request,fluxiq,resume-options}.ts` and README; tests `fluxnode/tests/restart/tests/{secret-inputs.test.ts,secret-lane.ts}`, `secrets/tests/resume-inputs.test.ts`, `server/fluxnode-api/tests/sdk-restart-secret-inputs.test.ts`, and additions to existing tests; docs `docs/fluxnodes/guides/runs-and-people.md`. Read the whole diff as a claim and finish it.

**Check in particular**
1. The HTTP route accepts `secretInputs` and nothing writes it: logs, events, refusal issues, idempotency store, act-scope identity, project files, audit and activity records.
2. A resume of the resumed run, a second restart before it ends, and an idempotent repeat of the resume each behave (a repeat with the same key compares no secret value).
3. A pipeline with secret inputs (`givenAgain`'s pipeline branch).
4. Who else reads `failed`/`run_failed` for this case, or the old words: grep Core `packages`, `apps`, `docs`, and downstream `domain/src`, `apps/extension/src`.
5. Whether the panel or chat shows a run waiting for secrets in words a person can act on. `packages/ui-components` and the panel settings page are not yours; list what is missing.
6. The paragraph edited in `runs-and-people.md` has one over-long line; wrap it.

Show the red for the restored-run test by reverting one line and restoring it (confirm with `git diff`). Run all of `s-secrets.md`'s acceptance, `packages/sdk` and `packages/contracts` tests included.

**Report:** `docs/working/fluxnode-only-plan/reports/t1130/s-secrets.md`, naming every public API change. Other workers (r2, p1b, p2) edit disjoint Core files at the same time.
