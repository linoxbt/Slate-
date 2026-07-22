import express from "express";
import { payRouter } from "./routes/pay.js";
import { healthRouter } from "./routes/health.js";

export function createServer() {
  const app = express();
  app.use(express.json());
  app.use(healthRouter);
  app.use(payRouter);
  return app;
}
