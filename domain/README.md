# FluxIQ Web Automation Domain

This package is the web environment for FluxIQ: the code that knows about
pages, tabs, controls and browser actions. FluxIQ Core stays generic and knows
nothing of the web. This package owns the domain manifest, the recording event
contract, state reducers, action interfaces, page-view code for the model, and
the client capability declarations.

## What it registers today

`createWebAutomationFluxIQ()` builds a FluxIQ runtime with this domain
registered: the manifest, the gateway inputs and outputs, the web runtime, the
native output nodes, and the recording domain definition used for saved
recordings. `registerWebAutomationDomain(fluxiq)` does the same on a runtime you
already have.

The web environment does not yet plug in through `defineEnvironment`. That
migration is planned. When it lands, this package will declare each web node
attribute, its matching weight and whether the model may see it, and Core will
score matches and mint node ids. Until then this package still builds its own
element handles and scores its own matches.

## Running it

From the repo root, run:

```bash
pnpm dev
```

That command runs the domain setup first, creating `.fluxiq/` in the repo root,
then starts the FluxIQ web panel with `FLUXIQ_ROOT` pointed at this repo. The
panel owns model keys, settings and projects. Add your model key there.

## Messages

The browser extension sends `client.recording_event` messages with
`domainId: "web-automation"` and one of the `WEB_AUTOMATION_EVENTS` event
types. Generic state and snapshot messages use `client.state_update` and
`client.snapshot`.

Every gateway message that represents a registered domain input includes
`metadata.inputId`. State and passive-evidence inputs have no output mapping.
Operator action inputs map deterministically to one registered output, which
is the only route by which a recording can create an executable policy action.

## What the model sees

A run sees the current page as the domain writes it: every element with visible
words or a control, with its attributes that matter, and nothing capped or
ranked. Secret-shaped values and card numbers are replaced by a marker before
anything is published. The model can ask for the whole page, hidden elements
included, and the domain answers with a full capture.
