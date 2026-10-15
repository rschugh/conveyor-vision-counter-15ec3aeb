import type { LaneId } from "./types";

export const LANE_COLORS: Record<LaneId, string> = {
  A: "#2c6bb3",
  B: "#6d4aa6",
  C: "#c8860d",
  R: "#c3342b",
};

/** Overlay palette, tuned for legibility over a dark video feed. */
export const OVERLAY = {
  tracking: "#3fd6e2",
  counted: "#f2a03c",
  approved: "#4fd18b",
  reject: "#ff6a5c",
  line: "#f2a03c",
  text: "#f4f6f3",
  shade: "rgba(12,16,16,0.72)",
  belt: "#2b3338",
  beltEdge: "#3b454b",
  tread: "#333c42",
};

/** Internal processing resolution for the video pipeline. */
export const FRAME_W = 960;
export const FRAME_H = 540;

/** Downscaled canvas used only for colour sampling (keeps getImageData cheap). */
export const SAMPLE_W = 240;
export const SAMPLE_H = 135;

/** Loop cadence in milliseconds. */
export const TICK_MS = 90;
