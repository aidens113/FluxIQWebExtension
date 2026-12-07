# Panel page kit: design note (panel-product, 2026-12-07)

## Where it lives

Core `apps/web/src/features/panel-kit/`, one barrel: `import { PageLayout, ... } from "<rel>/features/panel-kit"`.
Pages import from that barrel only, never from `features/programs/components` (the old home of the generic
controls, which panel-product moves into the kit in a later unit with zero change for kit importers).

## What is in it

Kit v1 re-exports the existing generic controls (their CSS is already global) and adds the page-level pieces
every feature re-implemented (`runs-empty`, `flows-note`, `security-title`, ...).

| Need | Use | Notes |
| --- | --- | --- |
| Page frame | `PageLayout` | `title`, `description?`, `actions?`, `back?: { href, label }`, `children`. One `h1`. |
| Header alone | `PageHeader` | Same props, no body (detail pages that lay out their own body). |
| A titled block | `PageSection` | `title`, `description?`, `actions?`, `children`. An `h2` card. |
| Load, fail, empty, show | `ResourceView` | Takes a `Resource<T>` (from `useResource`), `loadingLabel`, `errorTitle`, `errorMessage`, `isEmpty?`, `empty`, `children(data)`. |
| Loading | `LoadingState`, `SkeletonRows` | `SkeletonRows rows={3}` for lists. |
| Failed | `ErrorState` | `title`, `message`, `onRetry?`. role=alert. |
| Nothing yet | `EmptyState` | `title`, `description`, `action?`. |
| Inline message | `InlineNotice` | `tone`: info, success, warning, error. |
| Table | `DataTable` | `label`, `columns`, `rows`, `rowKeys`, `empty`. |
| Status | `StatusChip` | `tone`: ok, active, waiting, warn, danger, neutral; `label` in plain words. |
| Cloud browser status | `CloudBrowserBadge` | `status`: starting, ready, running, needs-you, stopped, problem. Fixed wording. |
| Buttons | `Button`, `LinkButton`, `IconButton` | `variant`: primary, secondary, danger, ghost. `LinkButton` is a Next link that looks like a button. |
| Run in cloud | `RunInCloudLink`, `cloudRunHref` | `/cloud/run?project=&flow=` (I-CLOUD-LINK). Show only when discovery's `cloudEnvironments`. |
| Watch a cloud browser | `WatchLiveLink`, `cloudBrowserHref` | `/cloud/browsers/<environmentId>` (remote-viewer's live view). |
| Forms | `Field`, `Combobox`, `Segmented` | `Field label hint error required` wraps one control. |
| Dialogs | `Modal`, `AlertDialog` | `AlertDialog` for confirm; `danger` for deleting. |
| Other | `KeyValue`, `Pagination`, `Menu`, `ClipboardButton`, `Toolbar`, `Breadcrumb` | As before. |

## Rules for pages

- One `PageLayout` per page; the primary action sits in `actions`, at most one `primary` button per view.
- Every async section goes through `ResourceView` (loading, error with Retry, empty with a next step).
- Words: "cloud browser" (never environment, runner or VM), "Run in cloud", "Data", "Export", "API access".
  Sentence case, no em dashes, written for the person.
- No feature-prefixed copies of empty, error, note, title or status styles. Layout-only CSS of a page's own
  content is fine. Colours only from tokens.
