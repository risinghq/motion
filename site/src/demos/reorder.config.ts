import { springDefaults, type TransitionParams } from "../playground/params";

export type ReorderParams = TransitionParams;

export const reorderDefaults: ReorderParams = {
  ...springDefaults,
  stiffness: 500,
  damping: 40,
};

export const tasks = ["Write", "Test", "Review", "Ship"];
