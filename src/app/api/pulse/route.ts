import { getLatestBlocks, getQubo, type BlockSummary, type Qubo } from "@/lib/qms";

const LIMIT = 40; // son 40 blok
const BATCH = 5;  // aynı anda en fazla 5 istek

export async function GET() {
  try {
    const blocks = (await getLatestBlocks()).slice(0, LIMIT);
    const result: Array<BlockSummary & { qubo: Qubo | null }> = [];

    for (let i = 0; i < blocks.length; i += BATCH) {
      const chunk = blocks.slice(i, i + BATCH);
      const qubos = await Promise.all(
        chunk.map((b) => getQubo(b.height).catch(() => null))
      );
      chunk.forEach((b, j) => result.push({ ...b, qubo: qubos[j] }));
      await new Promise((r) => setTimeout(r, 250));
    }

    return Response.json({ blocks: result });
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 502 });
  }
}
