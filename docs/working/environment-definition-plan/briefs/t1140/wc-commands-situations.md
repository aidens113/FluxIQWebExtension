# Brief wc (worker-heavy): the commands world and eight situations

**Goal.** Write one made-up world with no nodes at all, and eight situations on the any-environment harness, and find what in FluxIQ Core does not work in them. Everything is driven only as an outside developer drives FluxIQ; the harness already does that. You report product defects; you fix none. Parent brief (its rules bind you): `C:/Users/osrs_/FluxStuff/fxwork/t1140/!FluxIQWebExtension/docs/working/environment-definition-plan/briefs/t1140-any-environment-proof.md`.

**Tree.** Core at `C:/Users/osrs_/FluxStuff/fxwork/t1140/!FluxIQ`. **Owned:** `scripts/any-environment/worlds/commands/**`, `scripts/any-environment/worlds/hub/**` (built, passing: add tasks a situation needs, change nothing that passes), and the eight situation files below. **Must not touch:** `packages/**`, docs, other worlds, other situations, git, other trees, ports 3000, 4000, 4777. The harness files (`lib/**`, `run.mjs`, `host.mjs`, `program.mjs`, `README.md`) are shared with two workers running beside you: you are the first to use most stage controls, so mend what is broken in them, each as the smallest edit, reading the file again right before the edit, and list every edit and its reason in your report. `lib/` holds 14 files; put a new helper in a sub-folder.

**Read first.** `scripts/any-environment/README.md` (the whole interface, the situations section, and "What the hub shows about Core today": five known defects, do not rediscover them), `worlds/hub/*`, `situations/engine-restart-between-runs.mjs`, `lib/stage.mjs`, `docs/fluxnodes/guides/defining-an-environment.md`, `docs/fluxnodes/README.md` and what it links for a person's question, stop, budget and resume, `docs/architecture/environments.md`, and t1134's newer copy, read only, at `C:/Users/osrs_/FluxStuff/fxwork/t1134/!FluxIQ/docs/architecture/environments.md`. Earlier report: `reports/t1140/h1-harness.md` beside this brief's `reports` folder.

**Build.**
1. **commands**: a world whose views hold no nodes at all. Actions take parameters and answer data; the answer of one is the parameter of the next (look up a thing by name, then act on what was found, then read what the act left). Tasks: an act, a data task, a chain of three, and one whose inputs differ in later runs. Find out what Core does with a view of no nodes and an identity that has nothing to identify.
2. **Situations**, simulated, on hub unless another world fits better, one file each in `scripts/any-environment/situations/`:
   - `no-client-at-start`: the program runs before any client is connected; say what the developer is told, then the client comes and the run achieves.
   - `client-gone-mid-run`: the client goes away during a run and comes back; the run achieves and no act is made twice.
   - `engine-restart-during-run`: the engine is ended during a run and started again; say what the program sees, and what a second run then does.
   - `person-question`: a run asks a person a question and the program answers it (`answerPerson`), both ways.
   - `two-programs-at-once`: two programs run two tasks on one engine at once; both achieve, neither sees the other's acts or calls.
   - `wrong-definition-refused`: environment definitions that are wrong in several ordinary ways are each refused in plain words that say what to change, by `defineEnvironment`, by `fluxiq dev` and by the client.
   - `budget-spent`: a run whose budget runs out ends saying so, and resumes with more.
   - `stop`: Stop during a run ends it as stopped, with nothing made after it.
3. Every task: achievable by a person, a goal that names everything the oracle checks, an oracle that reads only the act log and state, a `simulate(request)` that decides only from what the request shows. Data tasks are written to t1134's API and marked `pendingOn: { task: "t1134", why }`; a task or situation stopped by a Core defect is marked pending on `"defect <short name>"` and left honest.

**Rules.** Plain words, no web, page, browser or DOM words. No oracle weakened, no caps, no reset between runs. For each defect: what, where in Core (file and line when you can find it), the exact command that reproduces it, and whether t1134's tree already changes it. Anything exploitable goes only in `C:/Users/osrs_/FluxStuff/fxwork/held-security/t1140.md`, with one line in your report saying a held finding exists.

**Heavy steps.** Every `run.mjs` call, build, typecheck or audit goes through `node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run t1140-wc --need-gb 2 -- <command>`, one at a time; keep waiting if the wait is long. Use `--out` folders of your own under `scripts/any-environment/runs/`. Leave no process running, and delete your run folders, when you finish.

**Acceptance.** `node scripts/any-environment/run.mjs --world commands`, `--world hub`, and each of your eight situations: every row either passes or is pending with a named cause you reproduced. `node --max-old-space-size=8192 scripts/structure-audit.mjs` shows nothing new from your files.

**Report** to `C:/Users/osrs_/FluxStuff/fxwork/t1140/!FluxIQWebExtension/docs/working/environment-definition-plan/reports/t1140/wc-commands-situations.md`: the table of rows, commands with observed output, every defect, harness edits, what is pending on t1134, what you did not verify. End with the return contract.
