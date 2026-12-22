import { useEffect, useState } from "react";
import { qmsRpc } from "@/lib/rpc";
import { FACTORY_ABI, FACTORY_ADDRESS } from "@/lib/factory";

export type FactoryStats = { tokens: bigint; wallets: bigint };

const read = (functionName: "totalTokens" | "uniqueCreators") =>
  qmsRpc.readContract({ address: FACTORY_ADDRESS, abi: FACTORY_ABI, functionName });

// Sayaçlar QMS RPC'den okunur (explorer'a istek yok): açılışta, refreshKey değişince ve pencereye dönünce
export function useFactoryStats(refreshKey: number): FactoryStats | null {
  const [stats, setStats] = useState<FactoryStats | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const [tokens, wallets] = await Promise.all([read("totalTokens"), read("uniqueCreators")]);
        if (alive) setStats({ tokens, wallets });
      } catch {
        // okunamadı: varsa önceki değer kalır, yoksa sayaç gizli kalır
      }
    };
    load();
    window.addEventListener("focus", load);
    return () => {
      alive = false;
      window.removeEventListener("focus", load);
    };
  }, [refreshKey]);

  return stats;
}
