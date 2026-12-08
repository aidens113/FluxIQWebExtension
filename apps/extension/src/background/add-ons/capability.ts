// What a person may grant an add-on, one by one. No capability lets an add-on answer an ask, start,
// stop or steer a run, or read anything of the person's.

export const ADD_ON_CAPABILITIES = ["needs.person_check", "needs.sign_in", "needs.permission_notify"] as const;

export type AddOnCapability = (typeof ADD_ON_CAPABILITIES)[number];
