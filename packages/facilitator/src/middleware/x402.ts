import { getAddress, verifyTypedData, type Address, type Hex } from "viem";
import { env } from "../env.js";
import { publicClient, getContracts } from "../chain.js";

/** The x402 "exact" scheme's signed authorization payload (EIP-3009). */
export interface X402Payload {
  from: Address;
  to: Address;
  value: string; // atomic USDC units
  validAfter: string;
  validBefore: string;
  nonce: Hex;
  signature: { v: number; r: Hex; s: Hex };
}

export interface X402PaymentHeader {
  x402Version: 1;
  scheme: "exact";
  network: "arc-testnet";
  payload: X402Payload;
}

export interface PaymentRequirements {
  x402Version: 1;
  accepts: Array<{
    scheme: "exact";
    network: "arc-testnet";
    maxAmountRequired: string;
    resource: string;
    description: string;
    payTo: Address;
    asset: Address;
    maxTimeoutSeconds: number;
    extra: { name: string; version: string };
  }>;
}

// ERC-5267 field. OZ's EIP712 (and thus MockUSDC) returns 0x0f; real Arc USDC
// reverts on eip712Domain() entirely, which we catch below.
interface Eip712Domain {
  name: string;
  version: string;
}

let cachedDomain: Eip712Domain | undefined;

/**
 * Resolves the USDC EIP-712 domain {name, version}, in order:
 *   1. USDC_EIP712_NAME/VERSION, if explicitly configured.
 *   2. ERC-5267 eip712Domain() — local MockUSDC inherits it from OZ's EIP712.
 *   3. the token's own name()/version() getters.
 *
 * Step 3 matters on real Arc, whose USDC does NOT implement ERC-5267 (the call
 * reverts) and whose domain name is "USDC" — not the "USD Coin" that Circle's
 * mainnet deployments use. Guessing that wrong makes every EIP-3009 signature
 * fail verification with "FiatTokenV2: invalid signature", so read it from the
 * contract rather than assuming a convention.
 */
export async function resolveUsdcDomain(): Promise<Eip712Domain> {
  if (cachedDomain) return cachedDomain;

  const { usdc } = getContracts();

  if (env.USDC_EIP712_NAME && env.USDC_EIP712_VERSION) {
    cachedDomain = { name: env.USDC_EIP712_NAME, version: env.USDC_EIP712_VERSION };
    return cachedDomain;
  }

  try {
    const result = (await publicClient.readContract({
      address: usdc,
      abi: [
        {
          type: "function",
          name: "eip712Domain",
          stateMutability: "view",
          inputs: [],
          outputs: [
            { name: "fields", type: "bytes1" },
            { name: "name", type: "string" },
            { name: "version", type: "string" },
            { name: "chainId", type: "uint256" },
            { name: "verifyingContract", type: "address" },
            { name: "salt", type: "bytes32" },
            { name: "extensions", type: "uint256[]" },
          ],
        },
      ] as const,
      functionName: "eip712Domain",
    })) as readonly [Hex, string, string, bigint, Address, Hex, readonly bigint[]];
    cachedDomain = { name: result[1], version: result[2] };
  } catch {
    // Real Arc USDC path: no ERC-5267, so ask the token for its own name/version.
    const stringGetter = (fn: "name" | "version") =>
      ({ type: "function", name: fn, stateMutability: "view", inputs: [], outputs: [{ type: "string" }] }) as const;

    const [name, version] = await Promise.all([
      publicClient.readContract({ address: usdc, abi: [stringGetter("name")], functionName: "name" }),
      publicClient.readContract({ address: usdc, abi: [stringGetter("version")], functionName: "version" }),
    ]);
    cachedDomain = { name: name as string, version: version as string };
  }

  console.log(`x402: USDC EIP-712 domain resolved to name="${cachedDomain.name}" version="${cachedDomain.version}"`);
  return cachedDomain;
}

export function buildPaymentRequirements(params: {
  resource: string;
  maxAmountRequired: string;
  domain: Eip712Domain;
}): PaymentRequirements {
  const { usdc, facilitatorSettler } = getContracts();
  return {
    x402Version: 1,
    accepts: [
      {
        scheme: "exact",
        network: "arc-testnet",
        maxAmountRequired: params.maxAmountRequired,
        resource: params.resource,
        description: "Slate agent payment",
        payTo: facilitatorSettler.address, // the `to` in receiveWithAuthorization
        asset: usdc,
        maxTimeoutSeconds: 300,
        extra: params.domain,
      },
    ],
  };
}

export function decodePaymentHeader(header: string): X402PaymentHeader {
  const json = Buffer.from(header, "base64").toString("utf8");
  return JSON.parse(json) as X402PaymentHeader;
}

/** Server-side EIP-3009 signature verification against the ReceiveWithAuthorization
 * typed-data struct. Returns true only if the signature recovers to `from`. */
export async function verifyPayment(payload: X402Payload): Promise<boolean> {
  const { usdc } = getContracts();
  const domain = await resolveUsdcDomain();
  const { v, r, s } = payload.signature;
  const signature = `0x${r.slice(2)}${s.slice(2)}${v.toString(16).padStart(2, "0")}` as Hex;

  return verifyTypedData({
    address: getAddress(payload.from),
    domain: {
      name: domain.name,
      version: domain.version,
      chainId: publicClient.chain!.id,
      verifyingContract: getAddress(usdc),
    },
    types: {
      ReceiveWithAuthorization: [
        { name: "from", type: "address" },
        { name: "to", type: "address" },
        { name: "value", type: "uint256" },
        { name: "validAfter", type: "uint256" },
        { name: "validBefore", type: "uint256" },
        { name: "nonce", type: "bytes32" },
      ],
    },
    primaryType: "ReceiveWithAuthorization",
    message: {
      from: getAddress(payload.from),
      to: getAddress(payload.to),
      value: BigInt(payload.value),
      validAfter: BigInt(payload.validAfter),
      validBefore: BigInt(payload.validBefore),
      nonce: payload.nonce,
    },
    signature,
  });
}
