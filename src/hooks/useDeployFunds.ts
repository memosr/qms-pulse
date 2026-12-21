import { useEffect, useState } from "react";
import { createPublicClient, encodeDeployData, http, parseEther, type Address } from "viem";
import { qmsTestnet } from "viem/chains";
import { MAX_SUPPLY, TOKEN_ABI, TOKEN_BYTECODE } from "@/lib/token";

// Bakiye ve maliyet, cüzdan hangi ağda olursa olsun doğrudan QMS RPC'den okunur (CORS açık)
const rpc = createPublicClient({ chain: qmsTestnet, transport: http() });

const FALLBACK_DEPLOY_GAS = BigInt(1_500_000); // estimateGas başarısız olursa
const MIN_DEPLOY_BALANCE = parseEther("0.001"); // ücret bilgisi de alınamazsa sabit eşik
const BUFFER_PCT = BigInt(120);
const HUNDRED = BigInt(100);

// En uzun ad/sembol ve en büyük arz ile tahmin: gerçek maliyet bunu aşmaz
const WORST_CASE_DATA = encodeDeployData({
  abi: TOKEN_ABI,
  bytecode: TOKEN_BYTECODE,
  args: ["X".repeat(32), "X".repeat(11), MAX_SUPPLY],
});

export type CostSource = "estimate" | "fallbackGas" | "fixed";
export type Funds = { balance: bigint | null; cost: bigint | null; costSource: CostSource | null };

const EMPTY: Funds = { balance: null, cost: null, costSource: null };

async function estimateDeployCost(account: Address): Promise<Pick<Funds, "cost" | "costSource">> {
  let gas = FALLBACK_DEPLOY_GAS;
  let costSource: CostSource = "fallbackGas";
  try {
    gas = await rpc.estimateGas({ account, data: WORST_CASE_DATA });
    costSource = "estimate";
  } catch {
    // tahmin edilemedi: yedek gas miktarıyla devam
  }
  try {
    const { maxFeePerGas } = await rpc.estimateFeesPerGas();
    return { cost: (gas * maxFeePerGas * BUFFER_PCT) / HUNDRED, costSource };
  } catch {
    return { cost: MIN_DEPLOY_BALANCE, costSource: "fixed" };
  }
}

// Hesap, ağ veya refreshKey değişince ve pencereye geri dönülünce (ör. faucet sekmesinden) yenilenir
export function useDeployFunds(account: Address | null, chainId: number | null, refreshKey: number): Funds {
  const [funds, setFunds] = useState<Funds & { account: Address | null }>({ ...EMPTY, account: null });

  useEffect(() => {
    if (!account) return;
    let alive = true;
    const load = async () => {
      const [balance, estimate] = await Promise.all([
        rpc.getBalance({ address: account }).catch(() => null),
        estimateDeployCost(account),
      ]);
      if (alive) setFunds({ account, balance, ...estimate });
    };
    load();
    window.addEventListener("focus", load);
    return () => {
      alive = false;
      window.removeEventListener("focus", load);
    };
  }, [account, chainId, refreshKey]);

  return account && funds.account === account ? funds : EMPTY;
}
