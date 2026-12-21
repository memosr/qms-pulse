import { getLatestBlocks, getQubo, isRateLimited, type BlockSummary, type Qubo } from "@/lib/qms";

const LIMIT = 40;          // son 40 blok
const CONCURRENCY = 4;     // aynı anda en fazla 4 QUBO isteği
const DEADLINE_MS = 12000; // bu süreden sonra yeni QUBO isteği başlatma

// Vercel CDN yanıtı tüm ziyaretçilerle paylaşır; explorer yükü ziyaretçi sayısından bağımsız kalır
const CACHE_OK = "public, max-age=0, s-maxage=15, stale-while-revalidate=45";

export async function GET() {
  const startedAt = Date.now();
  try {
    const blocks = (await getLatestBlocks()).slice(0, LIMIT);
    const qubos: Array<Qubo | null> = new Array(blocks.length).fill(null);

    // En yeni bloktan başlayarak sırayla dolduran küçük işçi havuzu.
    // 429 sonrası veya süre dolunca durur; eksikler sonraki istekte tamamlanır.
    let next = 0;
    const worker = async () => {
      while (next < blocks.length) {
        if (isRateLimited() || Date.now() - startedAt > DEADLINE_MS) return;
        const i = next++;
        qubos[i] = await getQubo(blocks[i].height).catch(() => null);
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));

    const result: Array<BlockSummary & { qubo: Qubo | null }> = blocks.map((b, i) => ({
      ...b,
      qubo: qubos[i],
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
