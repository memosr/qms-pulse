# QMS Pulse

**Live site:** [qms-pulse.vercel.app](https://qms-pulse.vercel.app)

**Live Proof-of-Useful-Work dashboard for QMS Testnet.** Watch every block's QUBO solution arrive, see how many blocks are finalized, and deploy your own ERC-20 in under a minute.

Unofficial community project. Data comes from [QMSScan](https://testnet.qmsscan.io).

![Overview](docs/screenshots/overview.png)

![Charts](docs/screenshots/charts.png)

![Deploy](docs/screenshots/deploy.png)

<p align="center">
  <img src="docs/screenshots/mobile.png" alt="Mobile view at 375 px" width="320">
</p>

## Why QMS

Most proof-of-work chains spend energy on hashes that have no use outside the chain. On QMS, every block carries the solution to a **QUBO** (quadratic unconstrained binary optimization) problem with 1,024 variables, the same class of problem behind logistics routing and portfolio optimization. For a given problem, a lower objective value means a better solution.

Each block solves a different problem, so objective values cannot be compared one to one across blocks: a lower value in one block does not mean that miner did better work than another. QMS Pulse shows the objective for each block to make that useful work visible, alongside how quickly blocks reach finality, without ranking blocks against each other.

## Features

- **Overview:** latest block, average block time, mining difficulty, finalized share of the last 40 blocks, and the lowest QUBO objective (labelled as not comparable across blocks), plus a live table of recent blocks with their objective values and finality status.
- **Block pages** (`/block/<height>`): time, difficulty, finality, transaction count, the reward breakdown (miner, burnt, finalization, finalization proof) and the block's 1,024-bit QUBO solution drawn as a 32x32 grid, with previous/next navigation and a link to the explorer. Block numbers in the Overview table open these pages.
- **Charts:** the QUBO objective per block and mining difficulty over the last 40 blocks.
- **Deploy:** connect any EIP-6963 wallet (MetaMask, Rabby, ...) and create a fixed-supply ERC-20 on QMS Testnet without writing code. Tokens are created through an on-chain factory, so usage is measurable: the tab shows how many wallets have created how many tokens. The app adds and switches the network, shows your QMS balance, estimates the deploy cost and points you to the faucet when you need gas.
- **English and Turkish**, remembered across visits, with locale-aware number formatting.
- Accessible tabs (keyboard navigation, ARIA roles), visible focus states, and a layout that works down to 375 px.

## Architecture

```
Browser ──every 6 s──▶ /api/pulse (Vercel CDN, s-maxage=4)
                           │
                           ▼
                    Route handler (Node)
                     ├─ getLatestBlocks()   "use cache", revalidate 2 s / expire 4 s
                     │      └─ GET testnet.qmsscan.io/api/v2/blocks
                     └─ QUBO for up to 8 missing blocks per call
                            ├─ in-process index of known QUBOs (bounded, 500)
                            └─ getQubo(height)  "use cache", 1 day
                                   └─ GET testnet.qmsscan.io/v1/blocks/{n}/qubo
```

- **Why a server route:** the QUBO endpoint does not allow CORS, so the browser cannot call it directly. The route also lets one cached response serve every visitor.
- **Next.js 16 Cache Components:** `getLatestBlocks` and `getQubo` use `"use cache"` with `cacheLife`. QUBO data never changes, so it is cached for a day. The block list is cached for a few seconds.
- **Freshness:** server cache (up to 4 s) + CDN (up to 4 s) + client poll (6 s) keeps the newest block within about 14 s of the explorer in the worst case, about 7 s on average.
- **Validation:** explorer responses are checked before use. An incomplete QUBO response throws, so it is never cached and gets retried later. A difficulty of `"0"` (filled in late by the explorer) is shown as `-`.

### Respecting the explorer's rate limit

The QUBO endpoint returns HTTP 429 after roughly 27 to 30 requests in a short window (about 10 s). QMS Pulse stays well below that:

- **Per-request budget:** each `/api/pulse` call fetches at most **8** missing QUBOs, 4 at a time. Missing blocks are taken alternately from the newest and the oldest end, so new blocks show up fast and older gaps still fill in.
- **Each block once:** a block's QUBO is fetched once and then served from cache, so polling more often does not increase QUBO traffic.
- **Backoff:** on a 429 the server stops sending QUBO requests until `Retry-After` passes (30 s if the header is missing).
- **Timeouts:** every explorer request times out after 8 s, and a route call stops starting new requests after 12 s.
- **Shared response:** the CDN serves one response to all visitors for 4 s, so explorer traffic does not grow with the number of visitors.

From a cold start, all 40 blocks have QUBO data within about a minute.

QUBO data is matched to blocks by block hash, so after a chain reorganization the new block's QUBO is fetched again; a QUBO response that belongs to a different block is not shown. Only finalized blocks' QUBOs are cached for a long time.

Block pages are fetched only when someone opens one: at most one block request and one QUBO request, both cached (finalized blocks whose difficulty and rewards are filled in for days, everything else for seconds, since the explorer can mark a block finalized before those fields arrive). Links to block pages do not prefetch. While the explorer's `Retry-After` is in effect, block pages send no requests and show a "Try again" button instead of retrying on their own. Whether a block is in the future is checked against the QMS RPC, not the explorer. Block pages are `noindex, nofollow`; `robots.txt` does not block them, so link previews keep working.

## Local setup

Requires Node.js 20.9 or newer.

```bash
git clone https://github.com/memosr/qms-pulse.git
cd qms-pulse
npm install
npm run dev        # http://localhost:3000
```

Quality checks:

```bash
npm run lint
npm run build
```

No environment variables are required.

## Deploy to Vercel

1. Import the repository in Vercel. The Next.js preset needs no changes.
2. Deploy. No environment variables are required.
3. Optional: set `NEXT_PUBLIC_SITE_URL` (for example `https://pulse.example.com`) if you use a custom domain, so social preview images use absolute URLs on that domain. Without it, Vercel's production URL is used.

Security headers (`frame-ancestors 'none'`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) are set in `next.config.ts`. A strict script CSP is intentionally not set, so wallet extensions and chart styles keep working.

## Smart contract

The Deploy tab calls `TokenFactory`, deployed on QMS Testnet at [`0xc0285A3396Fe14EEdf4342b202101eA399864F83`](https://testnet.qmsscan.io/address/0xc0285A3396Fe14EEdf4342b202101eA399864F83) (block 195048).

`createToken(name, symbol, supply)` creates a `PulseToken`, a minimal OpenZeppelin ERC-20 that mints the whole supply to the caller and has no later minting. The app reads the new token's address from the `TokenCreated` event in the transaction receipt. The factory keeps `totalTokens` and `uniqueCreators` counters, which the Deploy tab reads directly from the QMS RPC (no explorer requests). The factory has no owner, fee or upgrade path and never holds funds.

Source and tests live in [memosr/qms-token](https://github.com/memosr/qms-token):

```bash
git clone --recursive https://github.com/memosr/qms-token.git
cd qms-token
forge test -vvv
```

The tests cover the supply going to the creator, the `TokenCreated` event, `uniqueCreators` counting a repeat creator once, and fuzz tests over creators and the 1 to 10^15 supply range used by this app. The address and ABI used here are in `src/lib/factory.ts`.

## Project structure

```
src/
  app/              layout, page, block/[height] page, /api/pulse route, Open Graph image, icon
  components/       block/ (block page), Dashboard, BlocksTable, Charts, DeployToken, FactoryStatsLine, FinalitySteps, LangSwitch, WalletIcon
  hooks/            usePulse (polling), useDeployFunds (balance and cost), useFactoryStats, useFinality, useLang
  lib/              qms (explorer client), blockPage, rpc, factory, i18n, format, wallet, chain, ui
```

## License

[MIT](LICENSE)

---

## Türkçe

QMS Pulse, QMS Testnet için canlı bir Proof-of-Useful-Work panelidir. QMS'te her blok, 1.024 değişkenli bir QUBO optimizasyon problemini çözer; panel her bloğun QUBO sonucunu, madencilik zorluğunu ve kesinleşme durumunu gösterir. Her blok farklı bir problem çözdüğü için sonuçlar bloklar arasında birebir kıyaslanamaz. Deploy sekmesinden kod yazmadan kendi ERC-20 token'ını oluşturabilirsin. Token'lar zincirdeki bir factory üzerinden oluşturulur ([`0xc0285A3396Fe14EEdf4342b202101eA399864F83`](https://testnet.qmsscan.io/address/0xc0285A3396Fe14EEdf4342b202101eA399864F83)); sekme kaç cüzdanın kaç token oluşturduğunu gösterir. Her bloğun ödül dağılımını ve 1.024 bitlik QUBO çözümünü `/block/<numara>` sayfasında görebilirsin.

- Yerelde çalıştırmak için: `npm install` ve `npm run dev` (Node.js 20.9 veya üstü).
- Vercel'e deploy için ortam değişkeni gerekmez.
- Explorer'ın hız limitine uymak için her istekte en fazla 8 QUBO isteği atılır, 429 gelince `Retry-After` kadar beklenir ve yanıt CDN'de tüm ziyaretçilerle paylaşılır.
- Kontrat kaynağı ve testleri: [memosr/qms-token](https://github.com/memosr/qms-token).

Resmi olmayan bir topluluk projesidir.
