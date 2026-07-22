import type { Behavior, BehaviorCtx } from "./types.js";
import { behavior as primeEarner } from "./primeEarner.js";
import { behavior as thinFile } from "./thinFile.js";
import { behavior as overUtilizer } from "./overUtilizer.js";
import { behavior as defaulter } from "./defaulter.js";

export type ProfileName = "primeEarner" | "thinFile" | "overUtilizer" | "defaulter";

export const behaviors: Record<ProfileName, Behavior> = {
  primeEarner,
  thinFile,
  overUtilizer,
  defaulter,
};

export type { Behavior, BehaviorCtx };
