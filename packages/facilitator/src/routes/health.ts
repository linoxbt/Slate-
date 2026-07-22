import { type Request, type Response, Router } from "express";
import { env } from "../env.js";
import { publicClient } from "../chain.js";

export const healthRouter = Router();

healthRouter.get("/health", async (_req: Request, res: Response) => {
  let chain: "connected" | "unreachable" = "unreachable";
  try {
    await publicClient.getBlockNumber();
    chain = "connected";
  } catch {
    chain = "unreachable";
  }

  res.json({
    status: "ok",
    chain,
    circle: env.CIRCLE_API_KEY ? "configured" : "unconfigured",
  });
});
