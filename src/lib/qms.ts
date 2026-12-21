import { cacheLife } from "next/cache";
import { EXPLORER_URL as EXPLORER } from "@/lib/chain";

const HEADERS = { "User-Agent": "qms-pulse (github.com/memosr/qms-pulse)" };
const FETCH_TIMEOUT_MS = 8000;
const DEFAULT_COOLDOWN_MS = 30_000;

export type BlockSummary = {
  height: number;
  timestamp: string;
  // Explorer yeni bloklarda difficulty'yi geç dolduruyor ("0" geliyor); o durumda null
  difficulty: string | null;
  finality: string;
  txCount: number;
};

export type Qubo = {
  objectiveValue: string;
  problemSize: number;
  instanceHash: string;
};

// /api/pulse yanıtındaki blok; istemci de bu tipi kullanır
export type PulseBlock = BlockSummary & { qubo: Qubo | null };

type RawBlock = {
  height?: unknown;
  timestamp?: unknown;
  difficulty?: unknown;
  finality?: unknown;
  transactions_count?: unknown;
};

type RawQubo = {
  block_number?: unknown;
  objective_value?: unknown;
  problem_size?: unknown;
  instance_hash?: unknown;
};

// Explorer 429 döndüğünde bu instance bir süre yeni QUBO isteği atmaz
let cooldownUntil = 0;

export const isRateLimited = (): boolean => Date.now() < cooldownUntil;

function startCooldown(retryAfter: string | null) {
  const seconds = Number(retryAfter);
  const dateMs = retryAfter ? Date.parse(retryAfter) - Date.now() : NaN;
  const ms =
    retryAfter && Number.isFinite(seconds) && seconds > 0
      ? seconds * 1000
      : Number.isFinite(dateMs) && dateMs > 0
        ? dateMs
        : DEFAULT_COOLDOWN_MS;
  cooldownUntil = Math.max(cooldownUntil, Date.now() + ms);
}

async function getJson(path: string): Promise<unknown> {
  const res = await fetch(`${EXPLORER}${path}`, {
    headers: HEADERS,
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (res.status === 429) startCooldown(res.headers.get("retry-after"));
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return res.json();
}

const isIntString = (v: unknown): v is string => typeof v === "string" && /^-?\d+$/.test(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function parseBlock(b: RawBlock): BlockSummary | null {
  if (!isNum(b.height) || typeof b.timestamp !== "string" || Number.isNaN(Date.parse(b.timestamp))) {
    return null;
  }
  return {
    height: b.height,
    timestamp: b.timestamp,
    difficulty: isIntString(b.difficulty) && b.difficulty !== "0" ? b.difficulty : null,
    finality: typeof b.finality === "string" ? b.finality : "unknown",
    txCount: isNum(b.transactions_count) ? b.transactions_count : 0,
  };
}

// Eksik veya bozuk yanıtta hata fırlatır; hatalar önbelleğe alınmadığı için sonra tekrar denenir
function parseQubo(q: RawQubo, height: number): Qubo {
  if (
    q.block_number !== height ||
    !isIntString(q.objective_value) ||
    !isNum(q.problem_size) ||
    typeof q.instance_hash !== "string"
  ) {
    throw new Error(`qubo ${height} incomplete`);
  }
  return {
    objectiveValue: q.objective_value,
    problemSize: q.problem_size,
    instanceHash: q.instance_hash,
  };
}

// Son bloklar tek bir istek: sık yenilenir. Sunucudaki veri en fazla 4 sn eski olur
// (2 sn sonra arka planda yenilenir, 4 sn sonra istek taze veriyi bekler).
export async function getLatestBlocks(): Promise<BlockSummary[]> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 2, expire: 4 });

  const data = (await getJson("/api/v2/blocks?type=block")) as { items?: unknown };
  if (!Array.isArray(data.items)) throw new Error("blocks: unexpected response");

  return data.items
    .map((b: RawBlock) => parseBlock(b))
    .filter((b): b is BlockSummary => b !== null);
}

// QUBO verisi hiç değişmez: uzun süre önbellekte kalır (hız limitine takılmayız)
export async function getQubo(height: number): Promise<Qubo> {
  "use cache";
  cacheLife({ stale: 3600, revalidate: 86400, expire: 604800 });

  return parseQubo((await getJson(`/v1/blocks/${height}/qubo`)) as RawQubo, height);
}

// Hangi blokların QUBO'su hazır, süreç içinde tutulur. "use cache" isabet edip etmeyeceğini
// önceden söylemediği için istek bütçesi bu dizine göre dağıtılır.
const MAX_KNOWN_QUBOS = 500;
const knownQubos = new Map<number, Qubo>();

export const knownQubo = (height: number): Qubo | null => knownQubos.get(height) ?? null;

export async function loadQubo(height: number): Promise<Qubo | null> {
  try {
    const q = await getQubo(height);
    knownQubos.set(height, q);
    if (knownQubos.size > MAX_KNOWN_QUBOS) {
      const oldest = knownQubos.keys().next().value;
      if (oldest !== undefined) knownQubos.delete(oldest);
    }
    return q;
  } catch {
    return null;
  }
}
