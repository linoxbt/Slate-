import { describe, expect, it } from "vitest";
import type { SignalBreakdown } from "@slate/shared";
import { generateMemo } from "../generate.js";
import { StubMemoProvider, type MemoProvider } from "../provider.js";

const profile = { agentId: 1n, wallet: "0xAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAa" };
const breakdown: SignalBreakdown = {
  settlementVolume: { points: 175, max: 260 },
  onTimeRepayment: { points: 240, max: 240 },
  counterpartyDiversity: { points: 172, max: 180 },
  accountAge: { points: 140, max: 140 },
  earningsVelocity: { points: 78, max: 120 },
  disputeRate: { points: 60, max: 60 },
};

class RandomTextProvider implements MemoProvider {
  async generate(): Promise<string> {
    return `random text ${Math.random()}`;
  }
}

describe("generateMemo", () => {
  it("produces the same hash across repeated calls with identical inputs", async () => {
    const a = await generateMemo(profile, breakdown, new StubMemoProvider());
    const b = await generateMemo(profile, breakdown, new StubMemoProvider());
    expect(a.hash).toBe(b.hash);
  });

  it("computes the hash over the deterministic input payload, not the LLM's text output", async () => {
    const stub = await generateMemo(profile, breakdown, new StubMemoProvider());
    const random = await generateMemo(profile, breakdown, new RandomTextProvider());

    expect(stub.text).not.toBe(random.text);
    expect(stub.hash).toBe(random.hash);
  });

  it("changes the hash when the breakdown changes", async () => {
    const a = await generateMemo(profile, breakdown, new StubMemoProvider());
    const differentBreakdown: SignalBreakdown = { ...breakdown, settlementVolume: { points: 200, max: 260 } };
    const b = await generateMemo(profile, differentBreakdown, new StubMemoProvider());

    expect(a.hash).not.toBe(b.hash);
  });

  it("changes the hash when the agent changes", async () => {
    const a = await generateMemo(profile, breakdown, new StubMemoProvider());
    const b = await generateMemo({ ...profile, agentId: 2n }, breakdown, new StubMemoProvider());

    expect(a.hash).not.toBe(b.hash);
  });
});
