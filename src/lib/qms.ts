import { cacheLife } from "next/cache";

const EXPLORER = "https://testnet.qmsscan.io";
const HEADERS = { "User-Agent": "qms-pulse (github.com/memosr/qms-pulse)" };

export type BlockSummary = {
  height: number;
  timestamp: string;
  difficulty: string;
  finality: string;
  txCount: number;
  gasUsedPct: number;
  reward: {
    miner: string;
    burnt: string;
    finalization: string;
    finalizationProof: string;
  } | null;
};

export type Qubo = {
  objectiveValue: string;
  problemSize: number;
  instanceHash: string;
};

type RawBlock = {
  height: number;
  timestamp: string;
  difficulty: string;
  finality: string;
  transactions_count: number;
  gas_used_percentage: number;
  reward_breakdown?: {
    miner: string;
    burnt: string;
    finalization: string;
    finalization_proof: string;
  };
};

// Son bloklar: 20 saniyede bir yenilenir
export async function getLatestBlocks(): Promise<BlockSummary[]> {
  "use cache";
  cacheLife({ stale: 10, revalidate: 20, expire: 300 });

  const res = await fetch(`${EXPLORER}/api/v2/blocks?type=block`, { headers: HEADERS });
  if (!res.ok) throw new Error(`blocks ${res.status}`);
  const data: { items: RawBlock[] } = await res.json();

  return data.items.map((b) => ({
    height: b.height,
    timestamp: b.timestamp,
    difficulty: b.difficulty,
    finality: b.finality,
    txCount: b.transactions_count,
    gasUsedPct: b.gas_used_percentage,
    reward: b.reward_breakdown
      ? {
          miner: b.reward_breakdown.miner,
          burnt: b.reward_breakdown.burnt,
          finalization: b.reward_breakdown.finalization,
          finalizationProof: b.reward_breakdown.finalization_proof,
        }
      : null,
  }));
}

// QUBO verisi hiç değişmez: uzun süre önbellekte kalır (hız limitine takılmayız)
export async function getQubo(height: number): Promise<Qubo> {
  "use cache";
  cacheLife({ stale: 3600, revalidate: 86400, expire: 604800 });

  const res = await fetch(`${EXPLORER}/v1/blocks/${height}/qubo`, { headers: HEADERS });
  if (!res.ok) throw new Error(`qubo ${height} ${res.status}`);
  const q = await res.json();

  return {
    objectiveValue: q.objective_value,
    problemSize: q.problem_size,
    instanceHash: q.instance_hash,
  };
}
