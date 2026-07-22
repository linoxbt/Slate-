import { keccak256, toHex, type Hex } from "viem";
import type { SignalBreakdown } from "@slate/shared";
import { getMemoProvider, type MemoProvider } from "./provider.js";

export interface MemoProfile {
  agentId: bigint;
  wallet: string;
}

export interface MemoResult {
  text: string;
  hash: Hex;
}

function buildPrompt(profile: MemoProfile, breakdown: SignalBreakdown): string {
  return [
    `Underwriting memo for Slate agent #${profile.agentId} (${profile.wallet}).`,
    "Signal breakdown:",
    ...Object.entries(breakdown).map(([name, { points, max }]) => `- ${name}: ${points}/${max}`),
    "Write a concise (2-3 sentence) underwriting rationale summarizing this agent's creditworthiness based on the signals above.",
  ].join("\n");
}

/**
 * memoHash is computed over the deterministic INPUT payload (profile +
 * breakdown), never over the LLM's free-text output — the output is
 * non-deterministic and provider-dependent, but the hash posted on-chain via
 * CreditOracle must stay reproducible regardless of which provider (or the
 * stub) generated the prose.
 */
export async function generateMemo(
  profile: MemoProfile,
  breakdown: SignalBreakdown,
  provider: MemoProvider = getMemoProvider(),
): Promise<MemoResult> {
  const structuredInputPayload = {
    agentId: profile.agentId.toString(),
    wallet: profile.wallet,
    breakdown,
  };
  const hash = keccak256(toHex(JSON.stringify(structuredInputPayload)));

  const text = await provider.generate(buildPrompt(profile, breakdown));

  return { text, hash };
}
