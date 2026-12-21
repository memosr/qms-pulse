import { useEffect, useState } from "react";
import { qmsRpc } from "@/lib/rpc";

// QMS'te finalized blok, son bloğun ~2 blok (~20 sn) gerisinde; 4 sn'de bir bakmak yeterli
const POLL_MS = 4000;
const TIMEOUT_MS = 5 * 60_000;

export type FinalityStatus = "idle" | "waiting" | "finalized" | "timeout";

// İşlemin bloğu, RPC'nin "finalized" bloğuna eşit veya ondan küçükse kesinleşmiştir
export function useFinality(blockNumber: bigint | null): FinalityStatus {
  const [result, setResult] = useState<{ block: bigint | null; status: FinalityStatus }>({
    block: null,
    status: "idle",
  });

  useEffect(() => {
    if (blockNumber === null) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const startedAt = Date.now();

    const check = async () => {
      try {
        const finalized = await qmsRpc.getBlock({ blockTag: "finalized" });
        if (!alive) return;
        if (finalized.number >= blockNumber) {
          setResult({ block: blockNumber, status: "finalized" });
          return;
        }
      } catch {
        // geçici RPC hatası: bir sonraki turda tekrar dene
      }
      if (!alive) return;
      if (Date.now() - startedAt >= TIMEOUT_MS) {
        setResult({ block: blockNumber, status: "timeout" });
        return;
      }
      timer = setTimeout(check, POLL_MS);
    };

    check();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [blockNumber]);

  if (blockNumber === null) return "idle";
  return result.block === blockNumber ? result.status : "waiting";
}
