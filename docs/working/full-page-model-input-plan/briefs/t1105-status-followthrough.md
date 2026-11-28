# t1105: newly merged status wording follow-through

Role: standard worker, gpt-6.1-sol medium. No git mutations or subagents.
Core tree: C:/Users/osrs_/FluxStuff/fxwork/t1105/!FluxIQ.
Goal: fix 24 new web-domain-wording failures introduced by t1099 after the reviewed initial intake.
Owned: packages/fluxiq/src/runtime/automation-activity/progress/words.ts; packages/fluxiq/src/ui/activity-status/status/words.ts; engine/automation/step-loop/{arrival,retry-wait}.ts wording only; directly affected adjacent status/progress/step-loop tests. The two engine files were added after the worker located the remaining six fingerprints there.
Read: these two modules, rule domain-boundary/wording.rule.mjs and your earlier report's scope only.
Use meaningful domain-neutral Core fallback wording (loading, destination, service, target, action); preserve the distinct failure/wait meanings and existing external wire kinds for compatibility.
Do not evade the guard with synonyms that remain browser-specific, string assembly, exemptions or new baseline entries. A broader domain wording port belongs to separate migration work.
Preserve trusted status.text overrides and human-readable status behavior; no model/provider/UI-schema changes.
Must not touch: audit scripts/config/baseline, shared docs, package versions, provider schemas, capture code, all other workers' files.
Tests: owning progress/status wording tests plus directly affected observer/view tests; no full suites, browser or paid runs. Typecheck touched package after source freeze if dependencies current.
Lead already merged t1099 dev into this tree; no need for worker git.
Report: docs/working/full-page-model-input-plan/reports/t1105-status-followthrough.md in downstream paired tree.
End with Outcome/Changed/Validation/Not verified/Report/Notes return contract.
