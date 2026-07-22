import { erc20Abi, parseEther, type Address } from "viem";
import { arcTestnet } from "@slate/shared";
import { getContracts, getOperatorWallet, publicClient } from "../chain.js";

const GAS_TOP_UP = parseEther("1"); // anvil ETH for a fresh key's gas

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

/** Mints MockUSDC to an address (test-only mint on the anvil USDC). */
export async function mintUsdc(to: Address, amount: bigint): Promise<void> {
  const { usdc } = getContracts();
  const operator = getOperatorWallet();
  const hash = await operator.writeContract({
    address: usdc,
    abi: [{ type: "function", name: "mint", stateMutability: "nonpayable", inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [] }] as const,
    functionName: "mint",
    args: [to, amount],
    account: operator.account!,
    chain: arcTestnet,
  });
  await publicClient.waitForTransactionReceipt({ hash });
}

/** Seeds the LiquidityPool with USDC (mint -> approve -> ERC-4626 deposit) so
 * draws have liquidity. Deploy.s.sol does NOT fund the pool — without this,
 * every draw reverts on pool.borrow. */
export async function seedPool(amount: bigint): Promise<void> {
  const { usdc, liquidityPool } = getContracts();
  const operator = getOperatorWallet();
  const lp = operator.account!.address;

  await mintUsdc(lp, amount);

  const approveHash = await operator.writeContract({
    address: usdc,
    abi: erc20Abi,
    functionName: "approve",
    args: [liquidityPool.address, amount],
    account: operator.account!,
    chain: arcTestnet,
  });
  await publicClient.waitForTransactionReceipt({ hash: approveHash });

  const depositHash = await operator.writeContract({
    address: liquidityPool.address,
    abi: liquidityPool.abi,
    functionName: "deposit",
    args: [amount, lp],
    account: operator.account!,
    chain: arcTestnet,
  });
  await publicClient.waitForTransactionReceipt({ hash: depositHash });
}
