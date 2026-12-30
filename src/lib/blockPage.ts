import { cacheLife } from "next/cache";
import { qmsRpc } from "@/lib/rpc";
import { getBlock, getQubo, isRateLimited, type BlockDetail, type QuboDetail } from "@/lib/qms";

// Yalnızca ondalık rakamlar, başında sıfır yok: "01", "+5", "1e3", "-1", " 7" ve "1.0" reddedilir
const HEIGHT_RE = /^(0|[1-9][0-9]{0,14})$/;

export function parseHeight(raw: string): number | null {
  if (!HEIGHT_RE.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) ? n : null;
}

// Gelecekteki blokları ayırt etmek için zincirin son bloğu explorer'dan değil QMS RPC'den okunur
async function getChainHeight(): Promise<number> {
  "use cache";
  cacheLife({ stale: 5, revalidate: 5, expire: 10 });
  return Number(await qmsRpc.getBlockNumber());
}

export type QuboState =
  | { kind: "ok"; qubo: QuboDetail }
  | { kind: "pending" }
  | { kind: "rateLimited" };

export type BlockPageState =
  | { kind: "invalid" }
  | { kind: "future"; height: number; latest: number }
  | { kind: "notFound"; height: number }
  | { kind: "rateLimited"; height: number }
  | { kind: "error"; height: number }
  | { kind: "ok"; block: BlockDetail; qubo: QuboState; latest: number | null };

async function loadQubo(block: BlockDetail): Promise<QuboState> {
  try {
    return { kind: "ok", qubo: await getQubo(block.height, block.hash, block.finality === "finalized") };
  } catch {
    // Hash uyuşmazlığı veya eksik yanıt da "henüz hazır değil" sayılır
    return isRateLimited() ? { kind: "rateLimited" } : { kind: "pending" };
  }
}

// Sayfa başına explorer'a en fazla 2 istek: açılan blok ve onun QUBO'su (ikisi de önbellekten gelebilir)
export async function loadBlockPage(raw: string): Promise<BlockPageState> {
  const height = parseHeight(raw);
  if (height === null) return { kind: "invalid" };

  const latest = await getChainHeight().catch(() => null);
  if (latest !== null && height > latest) return { kind: "future", height, latest };

  let block: BlockDetail | null;
  try {
    block = await getBlock(height);
  } catch {
    return isRateLimited() ? { kind: "rateLimited", height } : { kind: "error", height };
  }
  if (!block) return { kind: "notFound", height };

  return { kind: "ok", block, qubo: await loadQubo(block), latest };
}
