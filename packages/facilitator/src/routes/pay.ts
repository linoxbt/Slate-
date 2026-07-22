import { type Request, type Response, Router } from "express";
import {
  buildPaymentRequirements,
  decodePaymentHeader,
  resolveUsdcDomain,
  verifyPayment,
} from "../middleware/x402.js";
import { settle } from "../settle.js";

export const payRouter = Router();

// Default price when a caller hasn't negotiated one — the amount the customer's
// signed authorization must cover. The signed `value` is the actual settled sum.
const DEFAULT_PRICE = "1000000"; // 1 USDC (6 decimals)

payRouter.all("/pay/:agentId", async (req: Request, res: Response) => {
  const agentIdParam = req.params.agentId;
  let agentId: bigint;
  try {
    agentId = BigInt(agentIdParam);
  } catch {
    return res.status(400).json({ error: `invalid agentId: ${agentIdParam}` });
  }

  const paymentHeader = req.header("X-PAYMENT");
  const domain = await resolveUsdcDomain();

  // No payment attached -> issue the 402 challenge.
  if (!paymentHeader) {
    const requirements = buildPaymentRequirements({
      resource: `/pay/${agentId}`,
      maxAmountRequired: DEFAULT_PRICE,
      domain,
    });
    return res.status(402).json(requirements);
  }

  // Decode + verify the signed authorization before attempting any settlement.
  let payload;
  try {
    const decoded = decodePaymentHeader(paymentHeader);
    payload = decoded.payload;
  } catch {
    return res.status(400).json({ error: "malformed X-PAYMENT header" });
  }

  const valid = await verifyPayment(payload);
  if (!valid) {
    return res.status(400).json({ error: "invalid payment signature" });
  }

  try {
    const result = await settle(agentId, payload);
    const body = {
      settled: true,
      path: result.path,
      txHash: result.txHash,
      agentId: agentId.toString(),
      amount: payload.value,
    };
    res.setHeader("X-PAYMENT-RESPONSE", Buffer.from(JSON.stringify(body)).toString("base64"));
    return res.status(200).json(body);
  } catch (err) {
    const message = (err as Error).message ?? "settlement failed";
    // Replay/expiry are permanent (a fresh signature is required); everything
    // else (RPC hiccup, gas) is transient and worth a retry.
    const permanent = /replay|expired|already used|AuthorizationExpired|AuthorizationAlreadyUsed|nonce/i.test(message);
    return res.status(permanent ? 400 : 502).json({ settled: false, error: message });
  }
});
