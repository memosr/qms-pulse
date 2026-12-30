import { cacheLife } from "next/cache";
import { EXPLORER_URL as EXPLORER } from "@/lib/chain";

const HEADERS = { "User-Agent": "qms-pulse (github.com/memosr/qms-pulse)" };
const FETCH_TIMEOUT_MS = 8000;
const DEFAULT_COOLDOWN_MS = 30_000;

export type BlockSummary = {
  height: number;
  // Zincir yeniden düzenlenirse aynı yükseklikte farklı blok olur; QUBO bu hash'e göre eşlenir
  hash: string | null;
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

// Blok sayfası için: çözüm bitleri ve QUBO'nun ait olduğu blok hash'i de gerekir
export type QuboDetail = Qubo & { solution: string; executionBlockHash: string };

// Explorer'daki ödül dağılımı (wei, ondalık metin: önbellek ve istemciye JSON olarak taşınır)
export type RewardBreakdown = { miner: string; burnt: string; finalization: string; finalizationProof: string };

export type BlockDetail = BlockSummary & { hash: string; rewards: RewardBreakdown | null };

// /api/pulse yanıtındaki blok; istemci de bu tipi kullanır
export type PulseBlock = BlockSummary & { qubo: Qubo | null };

type RawBlock = {
  height?: unknown;
  hash?: unknown;
  reward_breakdown?: unknown;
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
  execution_block_hash?: unknown;
  solution?: unknown;
};

// Explorer 429 döndüğünde bu instance bir süre yeni QUBO isteği atmaz
let cooldownUntil = 0;

export const isRateLimited = (): boolean => Date.now() < cooldownUntil;

// Bekleme süresinde istek atılmadan fırlatılır; önbellekte olan veri yine sunulur
export class RateLimitedError extends Error {
  constructor() {
    super("explorer rate limited");
  }
}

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

type GetOptions = { respectCooldown?: boolean; allowNotFound?: boolean };

// allowNotFound: 404'te null döner. respectCooldown: 429 beklemesi sürerken hiç istek atmaz.
async function getJson(path: string, opts: GetOptions = {}): Promise<unknown> {
  if (opts.respectCooldown && isRateLimited()) throw new RateLimitedError();
  const res = await fetch(`${EXPLORER}${path}`, {
    headers: HEADERS,
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (res.status === 429) {
    startCooldown(res.headers.get("retry-after"));
    throw new RateLimitedError();
  }
  if (res.status === 404 && opts.allowNotFound) return null;
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return res.json();
}

const isIntString = (v: unknown): v is string => typeof v === "string" && /^-?\d+$/.test(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isHash = (v: unknown): v is string => typeof v === "string" && /^0x[0-9a-fA-F]{64}$/.test(v);
const isUintString = (v: unknown): v is string => typeof v === "string" && /^\d+$/.test(v);

function parseBlock(b: RawBlock): BlockSummary | null {
  if (!isNum(b.height) || typeof b.timestamp !== "string" || Number.isNaN(Date.parse(b.timestamp))) {
    return null;
  }
  return {
    height: b.height,
    hash: isHash(b.hash) ? b.hash.toLowerCase() : null,
    timestamp: b.timestamp,
    difficulty: isIntString(b.difficulty) && b.difficulty !== "0" ? b.difficulty : null,
    finality: typeof b.finality === "string" ? b.finality : "unknown",
    txCount: isNum(b.transactions_count) ? b.transactions_count : 0,
  };
}

function parseRewards(r: unknown): RewardBreakdown | null {
  if (!r || typeof r !== "object") return null;
  const { miner, burnt, finalization, finalization_proof } = r as Record<string, unknown>;
  if (!isUintString(miner) || !isUintString(burnt) || !isUintString(finalization) || !isUintString(finalization_proof)) {
    return null;
  }
  // Madenci ödülü her blokta pozitiftir; 0 ise explorer dağılımı henüz doldurmamıştır
  if (miner === "0") return null;
  return { miner, burnt, finalization, finalizationProof: finalization_proof };
}

function parseBlockDetail(b: RawBlock, height: number): BlockDetail {
  const summary = parseBlock(b);
  if (!summary || summary.height !== height || !summary.hash) throw new Error(`block ${height} incomplete`);
  return { ...summary, hash: summary.hash, rewards: parseRewards(b.reward_breakdown) };
}

// Eksik veya bozuk yanıtta hata fırlatır; hatalar önbelleğe alınmadığı için sonra tekrar denenir
function parseQubo(q: RawQubo, height: number): QuboDetail {
  if (
    q.block_number !== height ||
    !isIntString(q.objective_value) ||
    !isNum(q.problem_size) ||
    typeof q.instance_hash !== "string" ||
    !isHash(q.execution_block_hash) ||
    typeof q.solution !== "string" ||
    q.solution.length !== q.problem_size ||
    !/^[01]+$/.test(q.solution)
  ) {
    throw new Error(`qubo ${height} incomplete`);
  }
  return {
    objectiveValue: q.objective_value,
    problemSize: q.problem_size,
    instanceHash: q.instance_hash,
    solution: q.solution,
    executionBlockHash: q.execution_block_hash.toLowerCase(),
  };
}

const LONG_CACHE = { stale: 3600, revalidate: 86400, expire: 604800 };
const SHORT_CACHE = { stale: 10, revalidate: 10, expire: 30 };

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

// Önbellek anahtarı blok hash'ini de içerir: zincir değişirse yeni blok için yeniden çekilir.
// Yalnızca kesinleşmiş bloğun QUBO'su uzun süre tutulur. QUBO başka bir bloğa aitse
// (explorer henüz güncellenmemiş) hata fırlatılır ve önbelleğe alınmaz.
export async function getQubo(height: number, blockHash: string, finalized: boolean): Promise<QuboDetail> {
  "use cache";
  cacheLife(finalized ? LONG_CACHE : SHORT_CACHE);

  const raw = (await getJson(`/v1/blocks/${height}/qubo`, { respectCooldown: true })) as RawQubo;
  const qubo = parseQubo(raw, height);
  if (qubo.executionBlockHash !== blockHash.toLowerCase()) throw new Error(`qubo ${height} hash mismatch`);
  return qubo;
}

// Explorer bir bloğu difficulty ve ödüller dolmadan "finalized" gösterebilir; böyle bir yanıt
// uzun süre önbellekte kalırsa eksik veri günlerce görünür. Uzun önbellek yalnızca her şey dolunca.
export const isBlockSettled = (b: BlockDetail): boolean =>
  b.finality === "finalized" && b.difficulty !== null && b.rewards !== null;

// Tek blok: kesinleşmiş ve verisi tamamsa günlerce, değilse birkaç saniye önbellekte. 404 kısa süre null olarak tutulur.
export async function getBlock(height: number): Promise<BlockDetail | null> {
  "use cache";

  const raw = await getJson(`/api/v2/blocks/${height}`, { respectCooldown: true, allowNotFound: true });
  if (raw === null) {
    cacheLife(SHORT_CACHE);
    return null;
  }
  const block = parseBlockDetail(raw as RawBlock, height);
  cacheLife(isBlockSettled(block) ? LONG_CACHE : SHORT_CACHE);
  return block;
}

// Hangi blokların QUBO'su hazır, süreç içinde tutulur. "use cache" isabet edip etmeyeceğini
// önceden söylemediği için istek bütçesi bu dizine göre dağıtılır. Kayıt blok hash'iyle eşleşmezse
// (zincir değişti) geçersiz sayılır ve yeniden çekilir; kesinleşince tekrar çekmeye gerek yoktur.
const MAX_KNOWN_QUBOS = 500;
const knownQubos = new Map<number, { hash: string; qubo: Qubo }>();

export function knownQubo(block: BlockSummary): Qubo | null {
  const entry = knownQubos.get(block.height);
  return entry && entry.hash === block.hash ? entry.qubo : null;
}

export async function loadQubo(block: BlockSummary): Promise<Qubo | null> {
  if (!block.hash) return null;
  try {
    const { objectiveValue, problemSize, instanceHash } = await getQubo(
      block.height,
      block.hash,
      block.finality === "finalized"
    );
    const q = { objectiveValue, problemSize, instanceHash };
    knownQubos.delete(block.height);
    knownQubos.set(block.height, { hash: block.hash, qubo: q });
    if (knownQubos.size > MAX_KNOWN_QUBOS) {
      const oldest = knownQubos.keys().next().value;
      if (oldest !== undefined) knownQubos.delete(oldest);
    }
    return q;
  } catch {
    return null;
  }
}
