import { connection } from "next/server";
import {
  getLatestBlocks,
  isRateLimited,
  knownQubo,
  loadQubo,
  type PulseBlock,
} from "@/lib/qms";

const LIMIT = 40;          // son 40 blok
const QUBO_BUDGET = 8;     // çağrı başına explorer'a en fazla 8 QUBO isteği
const CONCURRENCY = 4;     // aynı anda en fazla 4 QUBO isteği
const DEADLINE_MS = 12000; // bu süreden sonra yeni QUBO isteği başlatma

// Vercel CDN yanıtı tüm ziyaretçilerle 4 sn paylaşır; explorer yükü ziyaretçi sayısından bağımsız kalır.
// stale-while-revalidate yok: eski yanıt sunmak sunucu önbelleğinin üstüne gecikme ekliyordu.
// En kötü gecikme: sunucu 4 sn + CDN 4 sn + istemci yoklaması 6 sn ≈ 14 sn.
const CACHE_OK = "public, max-age=0, s-maxage=4";

// Eksikleri iki uçtan dönüşümlü sıralar (en yeni, en eski, ikinci en yeni...).
// Böylece yeni bloklar hızlı gelir, eski eksikler de sırasını kaybetmez.
function fairOrder<T>(items: T[]): T[] {
  const out: T[] = [];
  for (let lo = 0, hi = items.length - 1; lo <= hi; lo++, hi--) {
    out.push(items[lo]);
    if (lo !== hi) out.push(items[hi]);
  }
  return out;
}

export async function GET() {
  // Süreç içi QUBO dizini ve istek bütçesi her istekte çalışmalı; build'de prerender edilmesin
  await connection();
  const startedAt = Date.now();
  try {
    const blocks = (await getLatestBlocks()).slice(0, LIMIT);
    const missing = blocks.map((b) => b.height).filter((h) => !knownQubo(h));
    const queue = fairOrder(missing).slice(0, QUBO_BUDGET);

    let next = 0;
    const worker = async () => {
      while (next < queue.length) {
        if (isRateLimited() || Date.now() - startedAt > DEADLINE_MS) return;
        await loadQubo(queue[next++]);
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));

    const result: PulseBlock[] = blocks.map((b) => ({
      ...b,
      qubo: knownQubo(b.height),
    }));

    return Response.json({ blocks: result }, { headers: { "Cache-Control": CACHE_OK } });
  } catch (e) {
    console.error("[api/pulse]", e);
    return Response.json(
      { error: "upstream_unavailable" },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
