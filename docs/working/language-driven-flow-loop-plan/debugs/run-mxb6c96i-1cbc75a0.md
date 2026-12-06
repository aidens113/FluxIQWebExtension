# Live Haiku Debug Report — `run-mxb6c96i-1cbc75a0`

- **Scenario / Task:** `company-website` / `company-website-gas-engineers`
- **Model / Cap:** `claude-haiku-5-5` / `$0.25` (stopped early by lead at `$0.046764`, 57 steps, Attempt 1)
- **Run Folder:** `C:\Users\osrs_\FluxStuff\lab-runs\2026-12-05\run-mxb6c96i-1cbc75a0`
- **Verdict:** Visual skeleton fix verified 100% live; stopped early after Haiku repeatedly passed `processing: { process: null }` inside `complete` on a data task.

## What Worked (Fixes Verified Live)
1. **Visual skeleton / loading fix (`ead7aacfb`) verified 100% on all 3 branch clicks:**
   - Step `0012` (`click Everyone`): waited out skeletons -> returned 138 elements with `LIST t196` (8 records).
   - Step `0020` (`click Eastmoor`): waited out skeletons -> returned 135 elements with `LIST t196` showing all 7 Eastmoor cards (`Tomasz Wierzbicki`, `Priya Anand`, `James Whitlock`, `Kofi Mensah-Boateng`, `Grace Lindqvist`, `Bethan Crowe`, `Ollie Pratchett`), compared to an empty 79-element grid before the fix.
   - Step `0022` (`click Hollins Cross`): waited out skeletons -> returned 146 elements with all Hollins Cross cards immediately visible.
2. `core.loop_decision` steered cleanly in 1 call (`0017-0018`, `0029-0030`, `0045-0048`).

## What Blocked Attempt 1 (Model Behavior, Not a Crash)
1. After step `0020` (`click Eastmoor`) showed all 7 Eastmoor cards, Haiku assumed the branch chips were multi-select (`"Choose the Hollins Cross branch filter alongside Eastmoor"`) and clicked `Hollins Cross` (`0022`) without extracting Eastmoor first.
2. At steps `0035`, `0037`, and `0051`, Haiku called `complete` with `processing: { process: null, why: "..." }`, even after step `0042` (`core.set_result_processing`) had already succeeded (`ok: true`, `kept: 4`). Core rightly refused erasing a data declaration with `result_processing.invalid`.
