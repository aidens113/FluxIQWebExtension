/** Actual writer/yield boundaries require global verification; synchronous value reads need local checks. */
export type CaptureSourceCheck = (boundary?: "write" | "phase") => void;
