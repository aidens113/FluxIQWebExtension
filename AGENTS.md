# Agent Instructions

## Runtime Integration

Shared agent policy is installed globally from MeritPrompts. These project
rules supplement it and take precedence where they conflict.

- Codex sessions: read [CODEX.md](CODEX.md) for runtime guidance and the
  FluxIQ family lesson index.
- Claude Code sessions: read [CLAUDE.md](CLAUDE.md); its imports load the
  project rules and FluxIQ family lesson index. Global Claude settings own
  the MeritPrompts hooks; do not duplicate them in project configuration.
- Gemini (Antigravity) sessions: read [GEMINI.md](GEMINI.md) for runtime
  guidance, Antigravity subagent dispatch, and the FluxIQ family lesson index.

Codex model ceiling: GPT-6.1 Sol at Max effort. Never use Astra for any
role, fallback or review. Follow the shared Codex routing guide for worker
models and escalation.

Gemini (Antigravity) ceilings: do not use Orchestrator mode; the Gemini track
uses Gemini 4 Neon (High) as ceiling (High/Medium/Low by tier), and the
Antigravity Claude track uses Claude Opus 5.5 (`xhigh`) for supervisors and
Opus 5.5 (`high`) for heavy workers, never Fable. Follow the shared Gemini
guide for routing and escalation.

## Agent Roles

**Senior supervisor agent** — the agent the user prompts directly. It owns
coordination, delegation, integration, conflict resolution, verification, and
the final result. It declares the workflow mode, maintains working documents,
and is the only role that commits and pushes.

**Worker** — any agent invoked by another agent rather than by the user. A
worker executes one bounded brief, writes back to its own report file, and
reports honestly on what it did and did not verify. Workers never declare a
mode, never edit a shared document, and never commit or push.

A worker's completion report is a claim, not verification. The senior
supervisor agent confirms the result itself before treating it as done.

## Start Here

What you need to read depends on your role. Context is a budget; do not spend
it on documents your task will not use.

**Senior supervisor agent.** Read this file. Then, when the work warrants it:

- [MVP agent instructions](MVP_AGENT_INSTRUCTIONS.md) and the
  [30-day MVP implementation plan](FluxIQ%20Web%20Extension%20%E2%80%94%2030-Day%20MVP%20Implementation%20Plan.md)
  before planning, scoping, prioritizing, or delegating substantive MVP work.
  Skip them for narrow fixes and operational requests.
- The [working document index](docs/working/README.md), then the
  `Current State` section of the relevant document, before touching work
  already in progress.
- [Repository layout and commands](docs/architecture/repository-layout.md)
  when you need the package structure, tracking policy, or exact commands.

**Worker.** Read your brief, the files it names, and the `Current State` of
the working document it points to. Do not read the MVP planning documents,
the rest of a working document, or the rest of this file unless your brief
says to. If your brief is not enough to do the work correctly, say so instead
of reading broadly — an insufficient brief is the supervisor's defect to fix.

**Both roles.** The boundary, secret-handling, generated-data, and validation
rules in this file are binding whether or not you read the background
documents.

Re-read background documents only when the task changes scope or the user
asks for their current guidance.

## Working Documents Are Agent Memory

Agent context does not survive a session, and workers share no context with
each other or with the supervisor. Documents under `docs/working/` are the
only channel through which one agent's knowledge reaches the next.

- Record findings, decisions, and validation results as the work happens, not
  as an end-of-task summary.
- Brief every worker in writing before dispatch; each writes back to its own
  report file. Partition briefs by file, never by topic.
- Commit working document updates with the work that changed them.

The [agent working document protocol](docs/working/agent-working-doc-protocol.md)
defines layout, status vocabulary, ledger format, compaction, brief format,
and cross-repository pairing. Read it when creating or restructuring a working
document, not for routine updates.

## Workflow Modes

The senior supervisor agent classifies each user prompt into one of the modes
below and states it in the first user-facing response as `Mode: <mode name>`,
listing several in execution order if more than one applies. Do not repeat
the label in later updates for the same prompt, but announce a transition
once when it happens. Workers do not declare modes. Follow the user's intent,
and let the newest instruction take precedence. If the intended mode is
genuinely unclear, ask before beginning substantive work; minimal inspection
to explain the ambiguity is allowed. These are repository workflow modes, not
Codex product or collaboration-mode settings.

### 1. Plan And Write Working Doc

For investigation, audit, design, scoping, or planning before implementation.

Inspect the relevant extension, domain, scripts, and documentation first, then
create or update a document under `docs/working/` recording findings,
decisions, dependencies, risks, validation requirements, and detailed
implementation phases and steps. Make it concrete enough that another agent
can execute it without rediscovering the intended architecture. Do not begin
broad implementation unless the user also asks to execute the plan; small
investigative probes are allowed when needed for accuracy.

### 2. Execute Plan With Workers

For implementing an existing plan, completing its phases, or when the user
asks for subagents.

- Read the current working document before assigning or implementing work.
- Divide independent phases among workers where parallel work is safe,
  partitioning by file. If two briefs need the same file, the work is serial.
- The supervisor owns coordination, integration, conflict resolution, review,
  validation, and the final result.
- Update the working document as each step is assigned, completed, validated,
  blocked, or revised, and record the results of the checks you run.
- Continue through every requested phase unless the user pauses the work or a
  genuine blocker requires user input.

### 3. Editing, Iteration, And Bug Fixes

For focused implementation, extension UI refinements, runtime changes,
regressions, debugging, test failures, and incremental work that does not
require executing a full plan.

Reproduce or inspect current behavior before changing code whenever feasible,
and trace bugs to their underlying cause instead of patching symptoms. Keep
edits scoped, preserve established architecture, and add or update tests in
proportion to risk. Validate the affected extension and domain behavior
directly, including live browser testing when requested and available. Update
existing authored documentation when the change is substantial; a new working
document is not required for every focused edit.

### 4. Testing And Live Validation

For testing existing behavior, verifying completed work, reproducing a problem
live, operating a browser testing session, or making the FluxIQ panel and
extension available for interactive testing.

- Establish the expected behavior, then choose the narrowest useful
  combination of type checks, unit tests, smoke tests, extension builds, and
  manual browser tests.
- Inspect actual results. Do not report success from compilation alone or
  from a worker's completion report.
- For browser behavior, test the appropriate Chrome/Edge or Firefox build when
  the environment can load an unpacked extension. Record the browser, build
  target, page, and relevant extension state.
- Start, stop, or restart the FluxIQ web panel only when the user explicitly
  authorizes panel management for the current session. Keep a server needed
  for the user's live test running and provide its local URL and relevant
  state without exposing secrets.
- Preserve browser profiles, recordings, projects, and user data. Avoid
  destructive resets unless requested or approved; prefer isolated test data.
- Record exact failures, reproduction steps, environment details, and measured
  results. Distinguish verified behavior from remaining assumptions.
- This mode does not authorize broad product changes. If testing exposes a
  defect the user asked to fix, move to mode 3, then return here to verify.

If a prompt spans multiple modes, begin with the earliest necessary mode and
transition explicitly as work advances. Infer the practical mode when
confidence is high; otherwise ask.

### Delegation

Delegate to a worker when the task needs more than about five files read
whose content the supervisor will not need afterwards, when a run-fix-rerun
loop is expected, when edits are bulk and partitionable by file, or when
independent pieces touch no common file. Keep with the supervisor one- or
two-file edits it already understands, verification of worker claims,
integration, conflict resolution, and anything that needs the user's
conversation context. Dispatch has fixed overhead and a worker's claim still
needs verifying, so reads are the cost: route discovery through a worker or
`Explore` and read the conclusion. Briefs follow the protocol format, at most
40 lines; the worker's final message follows the protocol's return contract.

Model routing follows the global MeritPrompts rules and the current
runtime guide. Use the configured models and agent tools available in that
runtime. Claude Code tier names and model aliases apply only to Claude Code;
Codex and Gemini (Antigravity) each use their own supported models and tools.
Keep dependent work waiting for the worker result and verify it before
integration.

## Repository Boundaries

This repository is the downstream FluxIQ web-automation implementation. It is
not FluxIQ Core. `apps/extension` owns browser APIs, DOM access, recorder UI,
and browser-side execution; `domain` owns web-automation FluxIQ contracts,
state reducers, input/output mappings, and runtime adapters; generic gateway
and framework behavior belongs in Core. Durable project, policy, and recording
ownership belongs in Core, not extension-local storage. The extension may
import domain contracts; domain code must not depend on extension UI or
browser modules. Full structure is in
[repository layout and commands](docs/architecture/repository-layout.md).

The extension's chat renders from Core's `@fluxiq/ui-components`, so other clients
share it and it is updated centrally (user, 2026-11-02). `apps/extension/src/panel/chat`
is a thin adapter: approvals, routing, extension storage and `chrome.*` stay here behind
the package's ports, and rendering, stream models and styles change in Core. The
automation runtime is imported as `fluxiq/automation`; `fluxiq/automation-studio` is only
Core's panel controller.

**Core automates any environment, and knows nothing of the web (user, 2026-11-30):** "we
need to completely remove ALL mentions of web related stuff from core. Remember this will
be used on many platforms such as mobile, pc, and other custom clients" and "Core should
really be able to autoamte ANY environment! Given simply the input environment data (eg.
the web page text we currently feed in + instructions), available output actions, results
from actions, and input->output mappings for the recording". Every web concept (page,
site, address, tab, browser, DOM, selector, click, scroll, web model guidance and wording)
lives in this repository's domain and reaches Core through ports; nothing web-specific is
added to Core, and what is there moves out (the phase 0 audit in
`docs/working/full-page-model-input-plan.md`). The user confirmed the scope the same day:
"when i said any mention of web i meant in the logical core parts obviously not the control
panel", so Core's own panel and HTTP API stay. An environment plugs in through one
`defineEnvironment` (user: "100% implement the define environment shape").

**Clients handle inputs and outputs; Core automates what they present (user,
2026-12-02):** "the point is that devs/official client handle tthe inputs and outputs (via
client) and we handle that automation in core with what is presented" "via a standardized
data structure (environment nodes for instance)". Said when removing a planned screenshot
phase: "i never asked for screenshot based detection". So a client, a developer's or our
own, turns what its environment shows into environment nodes and carries out the actions
Core chooses; Core automates only over that structure and perceives nothing itself.
Lead's reading, not the user's words: no screenshot, pixel or coordinate handling is
planned in Core unless the user asks for it.

**No backward compatibility (user, 2026-12-02):** "no backwards compatability", approving
the lead's list of plan items the MVP does not need. Build no converter for saved Flows or
recordings, no alias for an old environment variable, route, record kind or name, and no
reader kept only for old data. When a shape changes, change its callers and its data in the
same unit; saved test Flows re-explore once. Lead's reading, not the user's words: this
holds until the user says there are outside users to protect.

**Environment nodes are identified by Core, from attributes the client sends (user,
2026-11-30):** "a GENERALIZED point scoring system for environmental nodes (elements, data
pieces, etc), where the client inputs the attributes (such as text, xpath, or whatever
else) and the core generates a hash id for that element. That way each client doesnt need
to have its own logic for that ... clients will need to be able to define all of the
weights for each attribute type, and the model should ONLY see an id next to each
environmental node. Also i want to standardize this language of node rather than element."
And: "the point scoring matching algo is in core BUT the client is repsonsible for defining
envrionmentnodes and the llm DOES NOT see the raw data, but rather just IDs & available
actions to interact with envrionment nodes"; "when defining the environment, the CLIENT
should determinie which envrionmentnode attributes a model sees. For instance web client
would want visibleText visible to LLM." So an environment declares each attribute's
matching weight and whether the model sees it (`showToModel` defaults to `true`, user 2026-12-05; set `showToModel: false` to hide internal/matching-only attributes); Core never shows undeclared or secret attributes.
This domain therefore declares attributes and weights and stops minting its own handles
and scoring its own matches, once its migration lands. Plan:
[environment-definition-plan.md](docs/working/environment-definition-plan.md).

**HARD RULE: FluxNodes are the only way to use FluxIQ Core (user, 2026-11-30):** "FLUXNODES
ARE THE ONLY WAY TO USE FLUXIQ CORE PERIOD. Clients simply wrap that, there is NO
alternative pathway." And: "All clients share the same unified sdk core system which is
fluxnodes. Doestn matter what type of client." The chat widget "should be a WRAPPER for
fluxnodes that also has all the UI components for chat in ts so other clients can use that
same ui componenets package wrapper thing." Earlier the same day: "the state based engine
for automated iteration of flow building and testing works with fluxnodes in the exact same
way on web as any otehr client right?" and "in fact the web client should just be using
fluxnodes in general right?" So the extension builds, runs, tests and repairs automation
only by running FluxNodes, through Core's `@fluxiq/ui-components` chat wrapper; the Lab,
which drives builds through that chat, does too; building, testing, offline simulation,
saving and replay behave the same for the web as for any other environment. This
repository never calls any other entry into Core's build or run engine. And (user, the
same day): "regardless of what client is connecting to (local or hosted server or cloud
server), the client uses the fluxnode sdk which should take in params for connecting to any
type of server". So the extension reaches Core only through `@fluxiq/sdk`, configured for
whichever server the person connects to (local, hosted, self-hosted or cloud), and never
through a connection of its own. Plan:
[fluxnode-only-plan.md](docs/working/fluxnode-only-plan.md).

**The panel owns configuration and projects; clients show what is happening** (user, 2026-11-27): "my suggestion
with unifiying UI is having large majority of config and adding keys and all that in the panel. This would go for
all clients. Managing projects, creating new ones, all that in the panel NOT the client. The client is just for
showing whats going on. You should be able to SEE all projects and the current flow being worked on from lcient
ofc". So keys, settings, and creating or managing projects live in the panel for every client (extension, SDK,
FluxNode). A client shows the work: every project and the Flow being worked on. Lead's reading, not the user's
words: the client keeps its chat, since the extension is chat-first (2026-09-29) and its chat is how a person asks
for work, and that chat is the same conversation the panel shows. Being built as t1095
(`docs/working/ui-unification-plan.md`). One exception, approved by the user the same way
on 2026-12-03: a local engine's own command line may add a model key and approve a client,
so a developer running only `fluxiq dev` needs no panel. Local only, never a hosted server.

**Any setting can be overridden; self-hosters set global values in a file** (user,
2026-11-30): "clients/individual fluxnodes should be able to override any config setting"
and "people who self-host their panel should be able to change all config values via a
file", "global values that is". So the panel holds the settings (2026-11-27 above), and
every setting resolves through one order, lowest first: Core's default, the self-hoster's
config file (global values), the panel (workspace, then project), the client, the FluxNode,
the single run. Each run records the value it used and where it came from. Overrides
change behaviour, never permissions: sign-in, IAM, tenant isolation, which keys and servers
exist and the dangerous-act question are set only by Core's default, the self-hoster's file
and the panel, never by a client, FluxNode or run (the lead's recommendation, approved by
the user 2026-12-03: "for points 1 and 2 do your recommended"). Plan: [fluxnode-only-plan.md](docs/working/fluxnode-only-plan.md), phase E.

Workspace packages link to FluxIQ Core in the sibling `!FluxIQ` checkout
(`C:\Users\osrs_\FluxStuff\!FluxIQ` on this machine; the copies under `F:\` are stale).
Changes there are allowed when needed to complete work here. Before the first
Core edit, alert the user that the task crosses the repository boundary,
identify the Core area and reason, and mention any expected compatibility
impact. Follow Core's own agent instructions while working there. Use workers
for clearly bounded Core investigation, implementation, or validation; the
supervisor remains responsible for cross-repository coordination, integration,
and final verification. Keep generic framework behavior in Core instead of
copying it here, and document any cross-repository contract dependency.

Never expose pairing tokens, bearer tokens, recorded page data, local browser
state, or secrets from `.fluxiq` or extension storage in logs or responses.

## Engineering Structure And Modularity

- **Fix the root cause, never cap the symptom (user, 2026-11-10):** "we should NEVER
  attempt to fix these problems by simply capping the symptoms. Instead we should come
  up with ways to fix the root cause, always". Lowering a timeout or a fixed wait,
  capping retries, calls, rounds or budget, suppressing a repeat, hiding an error, or
  special-casing one task, site or input is not a fix; trace why it happens and change
  that. If the cause is not yet fixable, report it plainly instead of shipping a cap.
- Organize code by narrow, cohesive responsibility. Extend the module that
  owns a capability or introduce a focused one rather than placing behavior in
  a convenient catch-all file. Split modules that mix unrelated
  responsibilities or become hard to test, replace, or debug independently.
- Keep public boundaries and dependency direction explicit. Prefer small,
  composable modules over shared mutable state or oversized coordinators.
- Keep wire-protocol changes synchronized across shared protocol types,
  background routing, domain gateway mappings, capabilities, tests, and
  architecture documentation.
- Preserve the distinction between state/passive evidence inputs and
  executable action inputs. An action input must map deterministically to a
  registered output; an unmapped input must not become executable.
- Keep Chrome/Edge side-panel and Firefox popup behavior aligned where the
  product contract is shared, respecting manifest and browser API differences.
- Tests live in a `tests/` subfolder of the directory that owns their
  subject: `a/b.ts` is covered by `a/tests/b.test.ts`. Never loose beside
  source; never in a separate mirrored tree. A test with several subjects
  goes in the `tests/` folder of the nearest directory containing all of
  them. Test support that ships stays in source.
- Placement follows FluxIQ Core's
  [code structure](../!FluxIQ/docs/architecture/code-structure.md):
  ownership / layer / feature / kind, a shared filename prefix becomes a
  directory, one exported thing per file, a barrel in every directory, and
  never extract-and-drop. The same budgets and checks apply here:
  `scripts/structure-audit.mjs` — mirrored from Core, change it there first;
  `scripts/check/core-mirror.mjs` fails `pnpm check` when the copy drifts —
  runs in `pnpm check` with this repository's own
  `.structure-baseline.json` and `scripts/structure-audit/config.mjs`, which
  additionally enforces that `domain/src` never imports `apps/extension/src`
  and that nothing here names a model provider's host, SDK or key outside the
  Lab's allow list: every model call goes through Core.
  Run `pnpm structure:baseline` after removing a violation. The task tooling
  and the build-cache engine are Core's, imported, not copied.

## Generated Data

Do not hand-edit generated or runtime state; regenerate it through the owning
script. No build output is tracked. Never commit `.fluxiq/`,
`apps/extension/dist/`, `apps/extension/build/`, `domain/.test-build/`, or
`domain/.script-build/`. Regenerate the extension bundles with
`pnpm --filter @fluxiq-web-extension/extension build` and the domain test build
with an unlabelled `pnpm --filter @fluxiq-web-extension/domain test`. The
per-path detail is in
[repository layout and commands](docs/architecture/repository-layout.md).

`apps/extension/build/` and `domain/.test-build/` were tracked until 2026-09-17.
Nothing read the committed copies, and their sourcemaps are single lines of
several hundred kilobytes that no merge tool can resolve, so parallel branches
could not have worked while they stayed in the index.

## Documentation Maintenance

After substantial changes, update authored documentation in the same work
unless the user says not to. Substantial changes include recording, snapshot,
state, or action behavior; gateway message or domain input/output contracts;
browser permissions, manifests, supported browsers, or build layout; pairing,
authentication, authorization, token storage, or privileged actions; extension
UI flows or browser-runtime architecture; FluxIQ setup, hosting, runtime
adapters, or folder layout; and persistence ownership or generated artifact
behavior.

When the user asks for documentation updates, treat them as required work.
Keep current-state design in `docs/architecture/` and task-specific plans in
`docs/working/`. Generated material under `.fluxiq/cache/docs/` is reference
output, not a substitute for authored documentation.

**Core's docs and README assume any client (user, 2026-12-02):** "THE WEB CLIENT IS ITS OWN
CLIENT!"; "Fluxiq should assume any client can be used. So dont use terminology related
to web please. You can use examples but thats it."; "The docs need to be easy to
understand, especially the readme!" Core's README and `docs/fluxnodes/` never mention the
web extension and use no web terms outside an example. This repository's own README
documents the web client, because it is that client. Every name in a code example is
introduced before the example that uses it. The README's running example is a very
simple website with its own small client (user, 2026-12-03: "Nobody knows what a kiosk
really means in this context ... rewrite the kiosk example to seomthing more relatable. EG
a very simple website"); it is an example, never FluxIQ's web extension.

## Validation

**Full suites run at most twice a day (user, 2026-10-01).** A merge into `dev`
is gated by narrow checks only: a typecheck of only the files the change
touched, the tests in the directories it changed and those that consume them,
and the structure audit (here the only gate `pnpm task finish` runs; in Core,
`pnpm task finish` runs the contract tests, the structure audit and the
changed-files typecheck; `--full-check` adds or runs `pnpm check`).
**Typechecks and builds cover only changed code (user, 2026-11-19: "max 2
typechecks per day, and extremely targeted ones the rest of the time";
2026-12-04: "MAKE THEM SMALLER OT ONLY ENCOMPASS CHANGED CODE").** The targeted
typecheck is `node C:/Users/osrs_/FluxStuff/!FluxIQ/scripts/typecheck-changed.mjs
--cwd <tree>` (Core's script; it works on either repository's tree and checks
only the changed files, reading what they import for its types). No brief asks
for a package typecheck (`tsc --noEmit` on a package, `pnpm check`,
`*:check`) or a full package build; a library is built only when a run cannot
start without it, through the build cache.
The full suites — `pnpm check`, `pnpm test`, `pnpm build`, Core's whole vitest
run — run as a sweep on `dev` at most twice a day, in the background, and
whatever they find is fixed forward. Never run a 15-30 minute suite before each
merge or after each fix: it is what made integration slow. Workers and leads
likewise validate a fix with the tests beside it, not whole package suites.
`pnpm task start --worktree` normally builds the whole downstream workspace.
Use `--skip-workspace-build` for narrow work, especially after the daily
allowance is used; it still prepares Core libraries and checks Core currency.
Build only the downstream packages the change needs afterwards.
Package-level commands are listed in
[repository layout and commands](docs/architecture/repository-layout.md).

Compilation and smoke tests do not prove live browser behavior. For changes to
content scripts, background/service-worker lifecycle, WebSocket reconnection,
pairing, permissions, cross-frame behavior, storage, popup/side-panel
behavior, or action execution, perform manual browser validation when feasible
and state what was and was not exercised.

Do not start the FluxIQ web panel by default. When the user explicitly asks
you to manage it, use `pnpm dev`; otherwise tell the user which command to run.

## Branches And Worktrees

Isolation is per unit of work, never per agent. A branch bounds a change, not a
worker: workers are ephemeral, several may serve one brief, and a re-dispatched
worker is still the same unit of work. Agent identity travels in commit
trailers instead. Full design and the measurements behind it are in
[the agent git workflow plan](docs/working/agent-git-workflow-plan.md).

MeritPrompts's automatic git management applies here only as this file allows:
branches go through `pnpm task`, never MeritPrompts's `branch.mjs`, and `main`
moves only as Committing And Pushing says.

The senior supervisor agent picks the tier when it writes the brief:

- **Direct on `dev`** for supervisor edits of at most two files it already
  understands — documentation, a ledger entry, config, a one-line fix. No
  ceremony, and this stays the common case.
- **A task branch** for any unit of work that has a brief. `pnpm task start
  <slug>` branches `task/t<NNN>-<slug>` off `dev`; `pnpm task finish <id>`
  integrates `dev`, merges back `--no-ff`, and deletes the branch.
- **A task branch plus its own worktree** — `pnpm task start <slug> --worktree`
  — when another agent is running repository-wide validation concurrently, when
  the work is experimental and may be thrown away, or for a long Lab or build
  run. The trigger is validation, not editing: concurrent workers editing
  disjoint files in one checkout are safe, but a validation run that reads a
  tree someone else is editing reports false failures and invites a worker to
  "fix" a file another worker is still writing.

**Up to four live Lab runs may be in flight at once, one per live lane** (user,
2026-09-29). Each live lane owns one of `lab-slots/slot-1` to `slot-4` for the
whole of its work, so no lane waits on another; the slot directory only says
who is running. Ports are allocated per run and Lab instances are labelled per
lane, so four runs do not share state. A live-run failure is a product or Lab
defect, never the machine: the stalls and crashes once blamed on load and
memory were a Lab defect (the network guard crashing the extension's service
worker as it started). Trace the failing step and the regression behind it.
The Lab itself refuses a live run after an empty balance, in a relaunch loop,
without a debug of the previous run, or on unchanged source after a failure;
there is no spending limit, and the spend ledger records each run's cost for
reporting. Overrides are files only the user creates
(`docs/architecture/testing-facility.md`, "Live-run waste guards").

**Low memory is not a reason to hold work** (user, 2026-11-23): "dont worry
about mem, we have pagefile". The page file (32 GB initial, 48 GB maximum)
gives the machine commit headroom. Do not delay, serialize or skip lanes,
builds or visible browser runs because free physical memory looks low; dispatch
them and let the heavy gate queue its heavy steps. The gate is
`node C:/Users/osrs_/FluxStuff/fxwork/.heavy-slots/heavy-slot.mjs run <label> -- <command>`:
every brief tells its agent to run each vitest group and build
through it (the changed-files typecheck and the structure audit are light and run directly, never queued), one at a time per team (2026-12-02: four teams' ungated typechecks left
78 MB free and failed tests by timeout).

Authoring worktrees live under `fxwork/` beside the checkout
(`C:/Users/osrs_/FluxStuff/fxwork/` here), never under `fxlab/`, which holds the
Lab's pinned test worktrees. `domain/package.json` links Core by a relative path
out of the repository, so Core must be the worktree's sibling; sibling worktrees
therefore share one Core, which is what makes a second worktree cost about four
seconds instead of fifty. A task that edits Core takes a nested layout with its
own Core worktree, and that worktree is on a branch of the same name rather
than detached, so one id names the unit of work in both histories and each side
keeps its own merge boundary. The shared Core stays detached and read-only,
which is what lets every other task share it.

A Core-paired task finishes here first, because this repository's checks build
against the Core worktree beside it and would fail the moment it went away;
`pnpm task finish` then names Core's branch and the command that closes it.
Core's merge runs in Core, under Core's own gates — merging it from here would
put a commit on Core's `dev` that Core's checks never saw. Abandoning, by
contrast, discards both sides at once, and refuses if either has commits that
never reached `dev`. Remove a
worktree with `pnpm task abandon` or `pnpm task finish`, never with
`git worktree remove --force`, which fails on `node_modules` and partly deletes
the tree before aborting.

Neither lifecycle can reclaim everything. A per-label test build directory is
cleared only when its own label runs again, and the shared Core is used by every
task beside it at once, so no task knows it was the last. `pnpm task prune`
removes both once nothing has touched them for three days and no process is
working inside them; `--dry-run` decides every refusal and changes nothing. It
never touches `test-runs/`, which holds evidence rather than build output.

Commits on a task branch carry `Task: t<NNN>`, and `Worker: <agent-label>` where
a worker produced the change. A task merges with `--no-ff` and the subject
`Merge task t<NNN>: <title>`, so first-parent history reads as a list of tasks
and `git revert -m 1 <merge>` undoes one cleanly. Commits are never squashed:
they are the step-by-step record, and the merge commit is the boundary.

Merge `dev` into the task branch and re-run the narrowest relevant checks before
merging back. That is what catches two tasks that changed different files and
still produced an incompatible system, which git cannot detect.

**Every test lane holds the latest `dev` before any test run** (user,
2026-11-25: "merge all test runs before doing more tests ... MERGE TO DEV AND
MERGE TEST LANES AFTER ANY SERIOUS UPDATES"). A finished, verified update is
merged into `dev` promptly, not held on its branch. Right after any merge into
`dev`, the lead merges `dev` into every open test lane (both repositories),
reinstalls and rebuilds what changed, and only then lets any further test run
start, whether scripted, provider-free or live. A lane in the middle of edits
takes the merge around its uncommitted files. The Lab refuses any run on a
tree that lacks `dev` (t1040 extends the live-run guard to every run).

## Committing And Pushing

Only the senior supervisor agent commits or pushes. Workers never do.

Push `dev` without being asked once all of the following hold:

1. The work is a complete, coherent unit — not a partial refactor or an
   experiment left mid-flight.
2. The relevant checks were actually run and observed to pass. Compilation
   alone, or a worker reporting success, does not qualify.
3. Nothing known to be broken is included.

When a change spans this repository and FluxIQ Core, push both `dev` branches
in the same work unit so the two sides do not drift, and say so.

Otherwise: commit locally and explain what is holding the push. Always state
what was pushed and what was not.

**Promote `dev` to `main` without being asked** (user, 2026-10-27: "automatically
manage pushing to main"). The senior supervisor agent fast-forwards `main` to a
`dev` commit and pushes it once a full sweep on that commit (`pnpm check`,
`pnpm test`, `pnpm build`, and Core's whole vitest run) passed and nothing known
to be broken is on it. Paired work promotes both repositories in the same unit.
Promotion is a fast-forward only (`git push origin <dev-commit>:main`); if `main`
has diverged from `dev`, stop and ask. Never promote through MeritPrompts's
`branch.mjs promote`, which also publishes packages.

These actions still require explicit user approval every time:

- opening a pull request into `main`;
- force-pushing anything;
- rewriting history, including `filter-repo`, `rebase -i`, and amends to
  already-pushed commits;
- deleting branches or tags on the remote, except a task branch already fully
  merged into `dev` (`git merge-base --is-ancestor` holds) and no longer an
  active lane, which the supervisor deletes locally and on the remote after it
  lands (lead's decision, 2026-11-10, when the user asked for one: the `--no-ff`
  merge commit keeps the history, and stale branches only hide live ones).

Never commit secrets, `.fluxiq` contents, recorded page data, browser
profiles, or run artifacts. Never use `--no-verify`.

## Automated Testing Facility Boundary

**Live model provider (user, 2026-10-30; updated 2026-12-05).** All live
model-backed tests use Anthropic Claude — **Haiku only** (user, 2026-12-05:
"to be clear about testing, only use haiku from now on. You can experiment with
thought lvls"). Do not run live tests on Sonnet or Opus; experimenting with
thinking/effort levels on Haiku is allowed. The Lab reads `CLAUDE_API_KEY` from
the repository's `.env.local` (or its explicitly supplied environment); never
print or commit the value, and never silently fall back to DeepSeek. Keep
scenarios and acceptance criteria unchanged for comparison, and record the exact
Claude model, thinking level, verdict, provider calls, billed cost and runtime.
**Audit what the model saw on every live run (user, 2026-12-05):** "when live
testing its VERY important taht you audit exactly what the model would have seen
when trying to complete a task so we can figure out any holes in the harness that
make it hard for model to perform well". After every live run, inspect the exact
requests, prompts, offered tools, environment views, and error/result payloads
the model actually received at each decision, and report any harness, framing,
prompt, or missing-context holes before running more.
Provider-free tests remain provider-free. Existing supervision and paid-launch
rules still apply.
**$0.25 per task, and no credits spent on runs that teach nothing (user,
2026-12-04):** "THE NEW LIMIT IS $0.25 per task. I dont want you burning all my
fucking credits on fluxnode tests that result in nothing valualbe. FIX THE ROOT
CAUSES AND MAKE THEM WORK". This replaces the 2026-10-30 allowance of $5 per
build: a live task (exploration, repairs and judging together) gets $0.25, and
a task that cannot finish within it is a product defect to fix at its cause
(cost per decision, prompt caching, wasted calls), never a reason to raise the
limit. Before any live run, every known defect it would hit is fixed and
proven offline. The same day: "make sure that llm prompt caching is actuallly
working properly", so every live run's report states each call's cache read and
written. And: "caching and all this other stuff needs to work as part of fluxiq
CORE. The user shouldnt have to worry about any of this." Prompt caching, the
purse and its accounting, and keeping a request's cached part stable are Core's
job on every path that calls a model, for every client and provider, with
nothing for a person, a developer or a client to set. A test harness or client
passes a key and a model name and uses Core's own model setup, so it tests what
a developer gets.

The browser testing facility is downstream web-automation infrastructure. Keep
scenario manifests, fixture websites, Playwright/browser drivers, extension
loading and control, DOM assertions, screenshot policy, and real-site controls
here. `packages/test-contracts` is private and repository-local; its contracts
are not FluxIQ Core public API.

Move a testing capability to Core only when it remains coherent after removing
all browser, DOM, URL, selector, tab, extension, and web-automation concepts,
and at least two real domain consumers require it. Any promotion must add a
public Core export, independent Core tests and documentation, a compatibility
assessment, and migration of this repository to the public seam. Core must
never import this repository or depend on its scenarios.

Run artifacts and browser profiles are disposable. Keep them in ignored
run-scoped directories; never commit captures or expose credentials, cookies,
authorization headers, pairing tokens, or recorded page data.

**Lab tests run on real websites, properly reviewed** (user, 2026-11-28): "From now on I want all lab tests to be
on real websites, properly reviewed, and we need to deep dive into how the model is getting fed information right
now." This supersedes the rule below for Lab tests: they target real sites, and every run is reviewed (its steps,
what the model was sent, the UI), not only scored. The Lab's launch entries still refuse anything outside the ten
realistic scenarios, so they must change before the next Lab round; until then the ten-scenario rule binds only
provider-free unit and harness checks. The model-input deep dive is the next work (page-diff-delivery-plan,
Current State).

**Lab and browser test runs use only the ten realistic scenarios** (user,
2026-09-29): everything-store, crossborder-marketplace, bigbox-retail,
job-board, local-classifieds, auction-marketplace, photo-social,
social-network-feed, company-website and professional-network. This covers
live and provider-free Lab runs, ui:e2e, demo-workspace, and Playwright specs
(the extension's content harness included), whether or not an LLM is called.
Other fixtures and synthetic pages are for unit tests that never open a
browser. The Lab refuses other scenarios at its launch entries.

**Every realistic task is achievable and unambiguous** (user, 2026-10-17): a person can do it on
the site as built; its instruction alone leads to exactly the answer its oracle expects, naming
every condition, column, order and value format the oracle checks in the site's own terms; and its
honest path fits one Flow's purse. Whenever a run or an audit shows otherwise, change the task's
wording, its oracle or its fixture to fit the site, keeping its intent, and never weaken an oracle
to accept a wrong answer. Changing a task is not teaching to the test: the model's guidance stays
generic.

**Data-scraping tasks must have data to verify** (user, 2026-10-17): every browser/Lab
scraping or dataset task must have actual matching rows on its fixture and a nonempty,
record-by-record expected dataset. An empty result does not qualify as scraping acceptance.
Revise empty task/variant fixtures, instructions and honest workflow/oracle together before
launch; never fabricate output, force a judge pass, weaken an oracle or teach guidance to the
fixture. Prove the positive matching browser path provider-free before paid execution.

**Only a few tasks run fully end to end** (user, 2026-10-17): a full live run (build from the
extension chat, the judged whole run, a zero-call replay) is time-intensive, so a breadth round runs
about one task per site end to end, plus reruns of tasks whose failures were fixed; every other task
is proven provider-free by the audit above (a browser path reaching its oracle, unambiguous wording).

**Several deterministic runs follow every exploration** (user, 2026-11-10): "you should always be
testing multiple deterministic runs after initial exploration runs on each task to make sure it
successfully uses the right flow, see how many model calls are made if any". Every task check, live
or provider-free, runs its first (exploring) attempt and then at least three more on the site as the
first left it (`lab attempt --attempts 4`). Each later attempt must be proven to run the
Flow its predecessor saved (the continuation proof), and its report names its path, Flow, model
calls (ideally none), and time. A single attempt is a diagnosis, never a task's acceptance. A later
attempt that strays from the saved Flow, or spends calls, is a defect to trace to its root.

**Every ongoing live run is overseen, and stopped early only when really needed** (user,
2026-11-24): "ongoing runs get some sort of oversight. If it keeps just doing the same thing again
and again and burning tokens it gets stopped early ONLY if really needed", and then "FROM NOW ON
EVERY LAB RUN IS MONITORED IN THAT WAY. NOT SO INTENSELY THAT IT WASTES CLAUDE TOKENS BUT JUST
ENOUGH TO CATCH REPEATING/NO PROGRESS". Every Lab run, live or provider-free, runs with the Lab's
run watcher, which reads the run's step files and raises an alert only on repeating or no
progress. The agent that launched the run waits on that alert (a Monitor on the watcher's alert
file), not on the logs, and reads the run only when it fires. It stops a run early only when the run
is plainly stuck repeating itself (the same kind of calls with no act and no new evidence) and the
product's own loop handling has already tried to steer it without effect, so more steps would
measure nothing. It never stops a run for being slow, for a hard task that is still making
progress, or to save money on a run that is still learning. A stopped run gets its debug, is
reported as a product defect with its cause, and is not relaunched until that cause is fixed and
proven offline.

**No arbitrary limit ends or resets a run** (user, 2026-11-24): "THERE SHOULDNT BE ANY ARBITRARY
FUCKING CALL LIMIT THAT RANDOMLY JUST RESETS EVERYTHING". No count of calls, steps, iterations or
steps without progress ends an attempt's round, and nothing sends the browser back to the start
page once the attempt has reached it: every round continues from the page as it stands. A
repeat is handled by loop detection and the model's own loop decision; only the result or the
purse ends a task. Raising such a number is not a fix; remove it.

**Fix an obvious shared problem before running more** (user, 2026-11-24): "dont just spam fucking
runs next time when an obvious problem that will effect other runs severely. FIX THE PROBLEM FIRST.
Then do more runs". When a run shows a defect that plainly will hit the other runs (the agent
loop, the round, the reader, the judge, the Lab itself), launch nothing more and stop runs already
showing it. Diagnose it from the recorded run, fix it, prove the fix offline on that recording,
and only then launch again. Never run more tasks "to see whether it is general".

**Every node retries automatically** (user, 2026-10-07): the first attempt plus
3 retries on every path (exploration, mid-build tests, candidate trials,
playback), waiting for the target first; only a lasting act whose effect is
uncertain is held back, and a build never gives up on a recoverable failure.

**A stale target is found again from the step that found it** (user,
2026-10-28): targets change easily, so a step whose target came from an earlier
step (a read list's row, a search result, a looked-up control) remembers that
source step; after its second failed retry the run re-runs the source step
internally, finds the same item again by its identity (never its old position
or handle), and spends the remaining retries on the fresh target. An item
truly gone is reported as gone. This holds on every path the retries do, and
never repeats a lasting act whose earlier attempt may have landed.

**A task ends only with its final result or with its budget gone** (user,
2026-11-03): "it needs to actually GET the final result, not just return a failed response (except for run out of budget on that task)... The only hard requriement is it NEEDS to keep retrying until final result achieved or budget out". A person pressing Stop still stops it. Being built by
[Answer First](docs/working/answer-first-plan.md), whose "Keep Going Until The
Result" lists every ending this removes. A lane must not add a new way for a task
to end in failure.

**One live exploration, then simulation** (user, 2026-11-03): "since we're switching
to a one-time exploration (MUST RESULT IN DESIRED FINAL RESULT), we use internal
state engine simulation to improve & test flow with EXACTLY same inputs as real
exploration calls recorded." The best-attempt Flow, notes and recording are saved,
and the next attempt uses, repairs and improves the Flow and still returns the
result. This replaces the next rule's live test inside a build as Answer First
lands; its "one judged whole run" stands and moves to the next real attempt.

**Every run's recording joins its Flow's offline suite** (user, 2026-11-30): "ANY further
exploration runs/repair runs should be added to the recordings for that flow, and used in
the offline engine to improve that flow now or in the future. The offline engine should be
able to run the flow in the offline engine with every previous state recording, see
results, fix problems seen in offline engine, and try agian till it works or something
else stops model." So a Flow keeps every recording of its exploration and repair runs; the
offline engine runs the Flow against all of them, the model fixes what fails and runs them
again, until every recording passes or the purse, the person or loop detection stops it.
A recording the model marks as replaced by a newer one of the same place (a redesign; the
marking is the lead's reading) is deleted (user, 2026-11-30: "replaced recordings should be
deleted"), with the reason noted on the Flow.

**HARD RULE: the offline engine is never left out (user, 2026-11-30):** "I want to be
extremely clear that there is no situation where the offline engine should be silently
excluded from fluxnodes. Since fluxnodes are the ONLY way to utilize fluxiq from now on
regardless of client, every single test run will use that offline engine unless its just
running a already created flow successfully with no required repairs/exploration." And:
"a run shouldnt fail just because agent couldnt use the offline engine, unless it should
have been able to of course, like if it just did exploration, tries offline engine runs, and
cant then that IS a failure. Also users SHOULD be able to turn off both exploration/repair
recordings & the offline engine if they want, but its ON by default, and ALL test runs that
we do live will use it". So both are on by default, the web included; a person may turn
either off in the panel (or a FluxNode's options). While on, every run that explores or
repairs goes through the engine, and a run that has its recordings but cannot run them fails
with the cause; while off, or with nothing to run it on, the run says so plainly and carries
on. Every live Lab run keeps it on: the Lab refuses a live run with it off. Plan:
[fluxnode-only-plan.md](docs/working/fluxnode-only-plan.md).

**An agent repeating itself is caught and steered** (user, 2026-11-03): "i want built in agent call loop detection. If an agent keeps doing the same thing over and over that needs to be detected and steered/stopped". Built into Core's evidence loop for every agent role, as
[Answer First](docs/working/answer-first-plan.md), "Loop Detection", describes.

**No model ladder: a task keeps the model it starts with** (user, 2026-11-20): "We're removing the ... ladder system for going to better models. from now on its just the model we start with." This supersedes the 2026-11-19 ladder (Haiku first, one sticky step up to Sonnet then Opus when stuck; t962, t964, t969). Nothing climbs to a stronger model when a task is stuck, and a loop decision no longer offers `escalate_model`. The judge stays on that same model too (user, 2026-11-20: "YES judge stays on same model so we dont burn credits"), so an unreadable judge reply is asked again on it; the build, its repairs and later attempts likewise. The starting model was Haiku for build and judge (the lead's recommendation, approved by the user 2026-11-20: "yes for everything"), measured on the scoreboard in [the data-first simplification plan](docs/working/data-first-simplification-plan.md); the no-ladder rule is built (t983, t1012). **Since 2026-11-25 Lab and live runs start on Sonnet** (user: "I think for now lets just increase model to a sonnet model"): every launch passes `--llm-model claude-sonnet-5-5`, and the build, judge, repairs and later attempts stay on it. Core's built-in default stays Haiku until the user says otherwise. **Since 2026-12-04 live tests use Haiku as well** (user: "i want you to use haiku as well"; the lead's reading, not the user's words: each live test task runs on `claude-haiku-5-5` as well as `claude-sonnet-5-5`, each within $0.25, and each run keeps the model it starts with).

**The model gets the entire page, no exceptions** (user, 2026-11-28): "we need to feed the entire page to the model, no
exceptions. This is causing 99% of all problems. Lets completely redo the page input. Rather than some weird custom parser,
just remove dead characters ('<','/>',etc )" and "The main issues are 100% the fact that we tried saving tokens by reducing
data, but actually just made things 10x more complicated for no reason. That ends today." This supersedes the 2026-11-25 rule
below on diffs and a page data limit. Plan: [full-page-model-input-plan.md](docs/working/full-page-model-input-plan.md).

**No look action** (user, 2026-11-28): "remove the look action entirely. Its stupid and makes no sense. Like wdym describe an
element? that shouldnt even be something the model needs to do." The model is never offered a tool whose only job is to look
at or describe the page; the page is already in front of it.

**Preview limits never limit captured data** (user, 2026-11-28): "this should ONLY apply to what hte model sees. The flows
that read list for instance should ALWAYS be capturing 100% of this data no matter what. At runtime, epxloration,
whatever." Model-view shortening must never change extraction fields, row coverage, retained datasets, exploration,
runtime or replay. Capture the full target collection; any unavailable or incomplete coverage must be explicit.
The user also said "we can cap it by tokens before collapsing a list": show a full list while it fits the model-view
token allowance, rather than always shortening to a fixed number of records. Token estimates must be named as estimates.
"We should encourage the model to create flows around the data even without seeing it all, testing flows first, then
seeing the output to see if it matches what user wants." Guidance should encourage authoring against complete datasets,
testing the whole Flow when it should work, then inspecting its processed output and repairing it against the task.

**Extraction takes an element's whole hierarchy as data** (user, 2026-11-28): "Rather than simply having these rigid data
types like read a list, just extract the jsonify data straight from elements. In many cases a list of grid items or items in
general are contained within a heriarchical element ... And preserve all the element's given data. This way the data
processing layer will have everything it needs to work with the data & clean it up however."

**Data processing is node-based and separate from actions** (user, 2026-11-28): "It should give the model access to any type
of logical flow node processing. Basically data processing should be node-based just like normal operation, but its
separated from the part of the flow that does actions & interacts with the client entirely."

**Every chat message is written for the person** (user, 2026-11-28): "EVERY SINGLE MESSAGE should be completely tailored
towards the human! No bullshit, easy to understand from the user's POV, not sounding like a complete bot (NO EM DASHES)".
This covers every message the product shows a person, in the extension and the panel. How (user, the same day): "we can
basically do like a wrapper where every time we call model we tell it to generate short msg for user explaining exactly
whats happening. Rather than random core messages that dont make much sense." So every model call also returns a short
message for the person, and that is what the chat shows; Core's own canned messages remain only for moments with no model
call (a page loading, a humanness pause).

**Audit Core for extension logic** (user, 2026-11-28): "an immediate audit needs to be done on whether the extension logic is
being contaiminated into the core fluxiq repo." Tracked in the full-page plan, phase 0.

**The page reaches the model as run-scoped diffs; there is no look command** (user, 2026-11-25): "rather than sending the entire page every single time, we do like a github style of data transmission ... Where we transmit the first version of the page (url), then send any differences in data on that page with specific url in the future (of the run) only ... this would be run-specific NOT something that is stored between runs. Also model should have ability to ask for full page if it needs. But no more look command, its ridiculous. ALso ensure there is a data limit on pages to ensure we dont just send everything on every singel request." So: the first time a run's model meets a page address it gets that page's whole cleaned view; afterwards it gets only what changed on that address, automatically with every result, never by calling a look; it may ask for the whole page again; page data in any one request stays within a set limit; nothing of it is kept between runs. A page address is its URL "not including the ? params" (user, 2026-11-25), so filtering, sorting or paging on the same path arrives as changes. This supersedes the 2026-10 "whole page, no element limits" reading for what each request carries. Page search goes too (user, 2026-11-25: "yes lets completely drop the search command"): there is no `find_on_page`, and the full-page request is the one way to see more than the view, hidden elements and their attributes included. Plan: [page-diff-delivery-plan.md](docs/working/page-diff-delivery-plan.md). Not yet built (2026-11-25).

**The framework drafts the Flow from what landed; the model edits it** (user, 2026-11-25): "Drafting the flow automatically will help in many situations, as long as the model is able and encouraged to edit it for more efficient flows." The build's draft is written by the framework from the acts and reads that worked, in order, with dead ends and repeats left out and the asked table's read as the result. The model is able and told to edit it: loops over repeated steps, parameters for typed values, the result read, and dropping waste. This adjusts the earlier rules that the model authors the draft live and that a recording is evidence, not a script. The draft starts from what ran, and the model keeps it general. Plan: [page-diff-delivery-plan.md](docs/working/page-diff-delivery-plan.md), W3. Not yet built (2026-11-25).

**The data layer dedupes and cleans by itself, from upstream data, and stays simple** (user, 2026-11-20): "the data layer should automatically remoe duplicates, and clean data using upstream data WHERE POSSIBLE. it should be kept simple." This restates the 2026-10-06 rule that post-processing dedupes by default. Read as (lead's reading, not the user's words): every result is deduplicated without the model asking; filtering, ordering and shaping use what the reads captured upstream (the page's own fields and markers, such as an ad or promoted flag or a date, kept beside the asked columns) before the model is asked for anything; and it is one plain stage, not a tool the model iterates on. Not yet built (2026-11-20).

**Extraction keeps every column; the model collects broadly; the framework does the heavy lifting** (user, 2026-11-20): "we should simply keep all columns data during extraction and have the data processing layer filter out what it needs to. This way we always have the data available. And encourage model to grab results for stuff that we may use, and tell it the data processing layer can remove bad results later. and yes obviously the framework should be doing as much heavy lifting as possible." A read stores every field it finds on each item, and the asked columns are a view over those rows; the build's guidance says over-collecting is fine because the data layer removes bad and repeated rows (in generic words that never mirror a realistic scenario). The plan and the lead's suggestions are in [the data-first simplification plan](docs/working/data-first-simplification-plan.md). Not yet built (2026-11-20).

**No PIN on normal actions, and never mid-Flow** (user, 2026-11-03): "NO PIN FOR ANY NORMAL ACTIONS. Maybe just a pin to do dangerous actions ONLY THE FIRST TIME A USER DOES IT, AND NEVER IN THE MIDDLE OF A FLOW, ONLY WHEN FIRST STARTING A FLOW/CHAT."
For the MVP there is no PIN at all (lead's decision, 2026-11-10, when the user
asked for one): a dangerous act (moving money, deleting, sending or posting)
asks a plain permission question once when a Flow or chat starts, never a PIN
and never mid-Flow.

**A connected client has model access (user, 2026-11-14 and 2026-11-16):** "if a client is connected, they are CONNECTED, meaning they have access to the basic feature of the fluxiq framework (llm)". No unlock step, unlock key, password re-entry, unlock ticket, PIN or "key locked" wait stands between an authenticated client (panel session, paired extension, SDK session) and the workspace's configured model key, after a restart, a reconnect or a logout included, and that covers standing authorizations such as a Flow's result check. Fix the backend and the client together; hiding a locked UI is not a fix. A missing key is a setup step, not a lock. Tenant and IAM isolation, revoking or disabling a client or key, and IAM denial still apply. This supersedes the locked-by-default designs in the hosted-platform and custody plans.

**Build the whole Flow first; test it whole only when it should work** (user,
2026-09-30 and 2026-10-02, reaffirmed 2026-10-29): a build explores and authors
the draft live, and its first run from the start is the test it asks for once it
believes the Flow works. A failed test is repaired live on the failing step, from
the page the test left, and the fix is checked by running from that step on. The
Flow runs from its start again, judged, only when the repair believes the whole
Flow works, and a finished Flow needs one judged whole run as it finally stands.
Core enforces this; a lane that changes the build loop must keep it.

**Reset as rarely as possible; judge the change, not the absolute state** (user,
2026-10-27, superseding the 2026-10-12 rule that reset before every trial): a trial
or judged run is judged against the site's state recorded just before it (from
exploration and earlier runs) and the change the task asks for. A cart that held 9
of an item and holds 10 after a trial of "add 1" passed, with no reset. A reset
through the site's own controls happens only where the before-state cannot make a
trial meaningful (a trial that would start already in the asked-for end state, or a
toggle the next run would flip back), undoing exactly this build's own lasting acts
and never touching what existed before the build began. Reversing the build's own
acts is not a new permission question and does not repeat a lasting act.

**Model guidance never teaches to the test** (supervisor, 2026-10-09): the
instructions, examples and feedback text the product gives a model (Core's
script format, tool descriptions, catalog text, trial feedback) never mirror a
realistic scenario's task, site, products, names or answer. The Lab measures
whether FluxIQ generalises; an example shaped like lane D's friend requests
would make a pass mean nothing. Examples use a different kind of site and act
with the same structure.

**Iterate fast and run multiple tasks in parallel wherever possible** (user,
2026-12-26): "make sure to keep iterating fast please. Do multiple tasks at once
wherever possible. Put this into agents.md as well please". Supervisors must fan
out disjoint work across parallel workers, batch independent reads/edits/builds,
and use fast targeted or offline replay checks between full sweeps rather than
serializing independent work.

**Majority symbolic execution; use LLMs sparsely to teach permanent symbolic
rules** (user, 2026-12-26): "lets go for the majority symbolic, ocassionally use
LLM to TEACH the model how to do it in the future. this is a very important
concept that I'd generally like to keep". Symbolic reasoning handles the default
path with zero LLM calls; opt-in LLM escalations (`teacherOnGap` / goal
translation) resolve genuine knowledge gaps and distill verified transitions
into permanent L2.5/L3 symbolic rules so repeat runs stay zero-LLM.

**Automated browser tests use normal unmodified Chrome and the real Extension
Chat UI** (user, 2026-12-26): automated real-website tests must move off
Playwright/Puppeteer onto a normal, unmodified Chrome browser (no stealth mods)
and drive every test through the actual FluxIQ Side Panel Chat UI (using only
compile-time-gated dev test hooks that are stripped from production builds).

**Pre-`main` `pixelscan.net/bot-check` extension hygiene check** (user,
2026-12-26): "it should be a policy to do that pixelscan check every time before
pushing main. this will help a lot with preventing our users from facing all
types of problems using the extension, which would be very bad". Before
promoting `dev` to `main`, run the stock-Chrome + unpacked FluxIQ extension
hygiene check against `https://pixelscan.net/bot-check` (stopping and reporting
if gated by a CAPTCHA) to verify the extension itself does not leak automation
markers, unintended window globals, or fingerprint anomalies that could cause
false flags for real users.

**Do not touch the CAPTCHA detection system without explicit human approval**
(user, 2026-12-26): "one instruction, do not touch the captcha detection system
at all without human approval. This is now a rule". Agents and workers must
never modify, refactor, relax, tighten, or add timers/workarounds to any CAPTCHA
or bot-challenge detection logic in the extension, domain, or lab scripts
without explicit prior approval from the user. Include this rule in the
must-not-touch constraints of every worker brief that touches extension content,
background, domain rules, or lab runners.
