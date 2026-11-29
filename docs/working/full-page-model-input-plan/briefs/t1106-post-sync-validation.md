Role: Heavy worker gpt-6.1-sol max; no source edits, git mutations or spawning.
Goal: refresh owning Core outputs and validate affected integration after t1108 dev sync.
Tree: t1106 Core now2d129bbea, fluxiq0.61.0/contracts0.29.0; downstream source fixes continue separately.
Lead offline frozen install passed and contracts normal build passed42.436s; do not repeat those without changed inputs.
Run normal cache-aware SDK/websocket builds, then FluxIQ build, then UI build; observe every exit and release downstream only after writers end.
Run contracts and fluxiq package checks on frozen sources, no full suite.
Run focused integration tests covering pure kernel JSON/selection, engine complete source, source wrapper/private stages and capture SQL lineage.
Use existing tests only: no test/source changes without reporting the exact defect and waiting for lead ownership decision.
Do not duplicate leader final finite/capture/feed matrices unless integration creates a concrete concern.
Own report appendix in reports/t1106-core-read-integration.md with exact commands/exits and output boundary.
No Lab/browser/provider/panel operations. No edits to shared docs, package versions or baselines.
Return Outcome/Changed/Validation/Not verified/Report/Notes (at most three note lines).
