// The first-party sample add-on's manifest, as data: the file a developer would ship as
// manifest.json. Only the `notifications` permission and no host permissions, so it can tell the
// person and can read nothing. A template for third-party add-ons.

export const SAMPLE_ADD_ON_MANIFEST = {
  manifest_version: 3,
  name: "FluxIQ Need Notifier",
  version: "1.0.0",
  description: "Shows a desktop notification when FluxIQ needs you. It solves nothing and reads nothing.",
  permissions: ["notifications"],
  background: { service_worker: "background.js" }
} as const;
