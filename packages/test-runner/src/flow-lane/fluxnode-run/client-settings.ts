/**
 * What the Lab sends as its client settings on every run: both on. A live Lab run always uses recordings and the offline engine
 * (the user's rule, 2026-11-30), so the Lab never offers a way to send either off; the live-run guard in `scripts/lab/live-guards`
 * refuses a launch that tries to.
 */
export const LAB_CLIENT_SETTINGS = Object.freeze({ recordings: true, offlineEngine: true } as const);
