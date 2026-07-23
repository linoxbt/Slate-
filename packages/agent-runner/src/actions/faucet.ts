import { erc20Abi, parseEther, type Address } from "viem";
import { arcTestnet } from "@slate/shared";
import { getContracts, getOperatorWallet, publicClient } from "../chain.js";
import { env } from "../env.js";

const GAS_TOP_UP = parseEther(env.GAS_TOP_UP_ETH);

/** Sends native gas to a freshly-generated wallet so it can send its first tx
 * (e.g. an agent registering itself). */
export async function fundGas(to: Address): Promise<void> {
  const operator = getOperatorWallet();
  const hash = await operator.sendTransaction({
    account: operator.account!,
    chain: arcTestnet,
    to,
    value: GAS_TOP_UP,
  });
  await publicClient.waitForTransactionReceipt({ hash });
}

/**
 * Gives an address USDC. On a local chain this mints from MockUSDC; against real
 * USDC (which has no public mint) it transfers out of the operator's own
 * faucet-funded balance. See env.USDC_FUNDING_MODE.
 */
export async function fundUsdc(to: Address, amount: bigint): Promise<void> {
  const { usdc } = getContracts();
  const operator = getOperatorWallet();

  const hash =
    env.USDC_FUNDING_MODE === "transfer"
      ? await operator.writeContract({
          address: usdc,
          abi: erc20Abi,
          functionName: "transfer",
          args: [to, amount],
          account: operator.account!,
          chain: arcTestnet,
        })
      : await operator.writeContract({
          address: usdc,
          abi: [{ type: "function", name: "mint", stateMutability: "nonpayable", inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [] }] as const,
          functionName: "mint",
          args: [to, amount],
          account: operator.account!,
          chain: arcTestnet,
        });

  await publicClient.waitForTransactionReceipt({ hash });
}

/**
 * Brings the LiquidityPool up to `target` USDC of assets so draws have
 * liquidity — Deploy.s.sol does NOT fund the pool, and without this every draw
 * reverts on pool.borrow.
 *
 * This is a top-up, not a deposit: it reads totalAssets() and only supplies the
 * shortfall. On anvil the pool starts empty so it deposits the full target as
 * before, but against a real chain — where a previous run's liquidity is still
 * sitting in the pool — it costs nothing to re-run. That matters when the
 * operator's faucet balance is the ceiling on the entire swarm.
 */
export async function seedPool(target: bigint): Promise<void> {
  const { usdc, liquidityPool } = getContracts();
  const operator = getOperatorWallet();
  const lp = operator.account!.address;

  const current = (await publicClient.readContract({
    address: liquidityPool.address,
    abi: liquidityPool.abi,
    functionName: "totalAssets",
  })) as bigint;

  if (current >= target) return;
  const shortfall = target - current;

  // In transfer mode the operator already holds the USDC — funding itself would
  // be a no-op transfer to its own address, so only mint when we actually can.
  if (env.USDC_FUNDING_MODE === "mint") {
    await fundUsdc(lp, shortfall);
  }

  const approveHash = await operator.writeContract({
    address: usdc,
    abi: erc20Abi,
    functionName: "approve",
    args: [liquidityPool.address, shortfall],
    account: operator.account!,
    chain: arcTestnet,
  });
  await publicClient.waitForTransactionReceipt({ hash: approveHash });

  const depositHash = await operator.writeContract({
    address: liquidityPool.address,
    abi: liquidityPool.abi,
    functionName: "deposit",
    args: [shortfall, lp],
    account: operator.account!,
    chain: arcTestnet,
  });
  await publicClient.waitForTransactionReceipt({ hash: depositHash });
}
