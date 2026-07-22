import type { AgentHistory, Counterparties } from "../signals.js";

const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgo(n: number, from: number = Date.now()): Date {
  return new Date(from - n * DAY_MS);
}

let nextId = 1n;
function id(): bigint {
  return nextId++;
}

const AGENT_ID = 1n;
const AGENT_WALLET = "0xAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAa" as const;

function mkAgent(registeredAt: Date): AgentHistory["agent"] {
  return {
    agentId: AGENT_ID,
    wallet: AGENT_WALLET,
    metadataUri: "ipfs://fixture",
    endpoint: "https://agent.example/fixture",
    registeredAt,
    frozen: false,
    delinquent: false,
    registeredTxHash: "0xregistered",
    updatedAt: registeredAt,
  };
}

function mkCreditLine(principal: bigint, active: boolean, openedAt: Date | null): AgentHistory["creditLine"] {
  return {
    agentId: AGENT_ID,
    principal: principal.toString(),
    indexSnapshot: "1000000000000000000000000000",
    openedAt,
    skimBps: 5000,
    active,
    updatedAt: openedAt ?? new Date(),
  };
}

function mkDraw(amount: number, newDebt: number, when: Date): AgentHistory["draws"][number] {
  return {
    id: id(),
    agentId: AGENT_ID,
    amount: Math.round(amount * 1e6).toString(),
    newDebt: Math.round(newDebt * 1e6).toString(),
    txHash: `0xdraw${id()}`,
    logIndex: 0,
    blockNumber: 1n,
    blockTimestamp: when,
  };
}

function mkRepayment(
  principal: number,
  interest: number,
  remainingDebt: number,
  when: Date,
): AgentHistory["repayments"][number] {
  return {
    id: id(),
    agentId: AGENT_ID,
    principal: Math.round(principal * 1e6).toString(),
    interest: Math.round(interest * 1e6).toString(),
    remainingDebt: Math.round(remainingDebt * 1e6).toString(),
    txHash: `0xrepay${id()}`,
    logIndex: 0,
    blockNumber: 1n,
    blockTimestamp: when,
  };
}

function mkSettlement(fromAddress: string, amountUsdc: number, when: Date): AgentHistory["settlements"][number] {
  return {
    id: `settlement-${id()}`,
    agentId: AGENT_ID,
    fromAddress,
    toAddress: AGENT_WALLET,
    amount: Math.round(amountUsdc * 1e6).toString(),
    token: "USDC",
    sendingNetwork: "eip155:5042002",
    recipientNetwork: "eip155:5042002",
    status: "completed",
    nonce: `nonce-${id()}`,
    txHash: `0xsettle${id()}`,
    circleCreatedAt: when,
    circleUpdatedAt: when,
    syncedAt: when,
  };
}

function mkDispute(jobRef: string, when: Date): AgentHistory["disputes"][number] {
  return {
    id: id(),
    agentId: AGENT_ID,
    jobRef,
    status: "resolved",
    createdAt: when,
    resolvedAt: when,
  };
}

/** Mirrors packages/indexer's getCounterparties() SQL grouping — keeps
 * fixtures internally consistent with the settlements they're derived from,
 * exactly like the real read layer would produce. */
export function aggregateCounterparties(settlements: AgentHistory["settlements"]): Counterparties {
  const byAddress = new Map<string, { totalAmount: number; paymentCount: number }>();
  for (const s of settlements) {
    if (s.status !== "completed") continue;
    const existing = byAddress.get(s.fromAddress) ?? { totalAmount: 0, paymentCount: 0 };
    existing.totalAmount += Number(s.amount);
    existing.paymentCount += 1;
    byAddress.set(s.fromAddress, existing);
  }
  return Array.from(byAddress.entries()).map(([fromAddress, v]) => ({
    fromAddress,
    totalAmount: v.totalAmount.toString(),
    paymentCount: v.paymentCount,
  }));
}

export interface Fixture {
  history: AgentHistory;
  counterparties: Counterparties;
}

/** Zero activity — the actual state of every real agent right now, since the
 * settlements table is empty pending the Circle Gateway access gap. */
export function thinFileFixture(): Fixture {
  const registeredAt = daysAgo(2);
  const history: AgentHistory = {
    agent: mkAgent(registeredAt),
    creditLine: mkCreditLine(0n, false, null),
    draws: [],
    repayments: [],
    scoreHistory: [],
    settlements: [],
    disputes: [],
    earningsRouted: [],
  };
  return { history, counterparties: [] };
}

/** 410+ day history, ~$50k lifetime across 12 counterparties, every
 * repayment episode closed same-day (well within the 3-day grace window),
 * a recent earnings uptick, zero disputes across 40 completed jobs. */
export function primeFixture(): Fixture {
  const registeredAt = daysAgo(415);
  const counterpartyAddresses = Array.from(
    { length: 12 },
    (_, i) => `0xC0000000000000000000000000000000000${i.toString(16).padStart(2, "0")}`,
  );

  const settlements: AgentHistory["settlements"] = [];
  // 34 older settlements ($1,300 each), older than the trailing 5-week window.
  for (let i = 0; i < 34; i++) {
    settlements.push(mkSettlement(counterpartyAddresses[i % 12], 1300, daysAgo(410 - i * 11)));
  }
  // 4 settlements inside the trailing 4-week baseline window (8-35 days ago) -> $1,000/wk baseline.
  for (let i = 0; i < 4; i++) {
    settlements.push(mkSettlement(counterpartyAddresses[(34 + i) % 12], 1000, daysAgo(10 + i * 6)));
  }
  // 2 settlements in the last 7 days -> last7d = $1,300, ratio = 1.3x baseline.
  settlements.push(mkSettlement(counterpartyAddresses[(38 + 0) % 12], 650, daysAgo(3)));
  settlements.push(mkSettlement(counterpartyAddresses[(38 + 1) % 12], 650, daysAgo(1)));

  const draws: AgentHistory["draws"] = [];
  const repayments: AgentHistory["repayments"] = [];
  // 5 draw/repay cycles, each closed the next day (well inside the 3-day grace window).
  for (const d of [400, 300, 200, 100, 10]) {
    draws.push(mkDraw(2000, 2000, daysAgo(d)));
    repayments.push(mkRepayment(2000, 0, 0, daysAgo(d - 1)));
  }

  const history: AgentHistory = {
    agent: mkAgent(registeredAt),
    creditLine: mkCreditLine(0n, false, daysAgo(400)),
    draws,
    repayments,
    scoreHistory: [],
    settlements,
    disputes: [],
    earningsRouted: [],
  };

  return { history, counterparties: aggregateCounterparties(settlements) };
}

/**
 * ~$8k lifetime across 2 heavily concentrated counterparties (top share
 * ~75%, well above the 35% concentration cap), repayments consistently late
 * (3/8 episodes closed within grace, 5 closed ~5.5 days after — ~1.8x the
 * 3-day grace window), no earnings in the last 7 days (stagnant/declining).
 */
export function overUtilizerFixture(): Fixture {
  const registeredAt = daysAgo(95);
  const counterpartyA = "0xA000000000000000000000000000000000000A";
  const counterpartyB = "0xB000000000000000000000000000000000000B";

  const settlements: AgentHistory["settlements"] = [];
  // 14 older settlements (>35 days ago): 10 to A, 4 to B.
  for (let i = 0; i < 14; i++) {
    const addr = i < 10 ? counterpartyA : counterpartyB;
    settlements.push(mkSettlement(addr, 500, daysAgo(90 - i * 4)));
  }
  // 2 more inside the trailing baseline window, both to A (A ends at 12/16, B at 4/16).
  settlements.push(mkSettlement(counterpartyA, 500, daysAgo(20)));
  settlements.push(mkSettlement(counterpartyA, 500, daysAgo(12)));
  // Nothing in the last 7 days -> velocity ratio = 0.

  const draws: AgentHistory["draws"] = [];
  const repayments: AgentHistory["repayments"] = [];
  const episodeDays = [85, 75, 65, 55, 45, 35, 25, 15];
  episodeDays.forEach((d, i) => {
    draws.push(mkDraw(1000, 1000, daysAgo(d)));
    const closeAfterDays = i < 3 ? 0.5 : 5.5; // first 3 on-time, remaining 5 late
    repayments.push(mkRepayment(1000, 0, 0, daysAgo(d - closeAfterDays)));
  });

  const disputes: AgentHistory["disputes"] = [mkDispute("job-1", daysAgo(40))];

  const history: AgentHistory = {
    agent: mkAgent(registeredAt),
    creditLine: mkCreditLine(0n, false, daysAgo(85)),
    draws,
    repayments,
    scoreHistory: [],
    settlements,
    disputes,
    earningsRouted: [],
  };

  return { history, counterparties: aggregateCounterparties(settlements) };
}

/**
 * One draw, 60+ days ago, never repaid (still active past 20x the 3-day
 * grace window). Sparse, stagnant settlement history, disputes present.
 */
export function defaulterFixture(): Fixture {
  const registeredAt = daysAgo(60);
  const counterpartyA = "0xD000000000000000000000000000000000000D";
  const counterpartyB = "0xE000000000000000000000000000000000000E";

  const settlements: AgentHistory["settlements"] = [];
  for (let i = 0; i < 10; i++) {
    const addr = i % 2 === 0 ? counterpartyA : counterpartyB;
    settlements.push(mkSettlement(addr, 200, daysAgo(59 - i * 5)));
  }
  // Nothing in the last 7 days -> stagnant.

  const draws: AgentHistory["draws"] = [mkDraw(2000, 2000, daysAgo(60))];
  const repayments: AgentHistory["repayments"] = []; // never repaid

  const disputes: AgentHistory["disputes"] = [mkDispute("job-1", daysAgo(30)), mkDispute("job-2", daysAgo(15))];

  const history: AgentHistory = {
    agent: mkAgent(registeredAt),
    creditLine: mkCreditLine(2_000_000_000n, true, daysAgo(60)),
    draws,
    repayments,
    scoreHistory: [],
    settlements,
    disputes,
    earningsRouted: [],
  };

  return { history, counterparties: aggregateCounterparties(settlements) };
}

/** 3 keeper-run cycles of grace, matching contracts/script/SeedConfig.s.sol's
 * delinquencyGraceEpochs=3, at the default daily keeper interval. */
export const GRACE_WINDOW_SECONDS = 3 * 86_400;
