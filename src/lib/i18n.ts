export type Lang = "en" | "tr";

const en = {
  // Genel ve Overview
  subtitle: "Live Proof-of-Useful-Work dashboard for QMS Testnet",
  languageLabel: "Language",
  tabsLabel: "Sections",
  tabOverview: "Overview",
  tabCharts: "Charts",
  tabDeploy: "Deploy",
  latestBlock: "Latest block",
  avgBlockTime: "Avg block time",
  difficulty: "Difficulty",
  finalized: "Finalized (last 40)",
  bestObjective: "Best QUBO objective",
  recentBlocks: "Recent blocks",
  block: "Block",
  age: "Age",
  objective: "QUBO objective",
  txs: "Txs",
  status: "Status",
  finalizedLabel: "Finalized",
  pending: "Pending",
  secondsUnit: "s",
  ageSeconds: "s ago",
  ageMinutes: "min ago",
  ageHours: "h ago",
  loading: "Loading live data...",
  error: "Could not load data. Retrying soon.",
  whatTitle: "What is useful work?",
  whatBody:
    "On QMS, miners don't waste energy on random hashes. Every block solves a QUBO optimization problem with 1,024 variables. A lower (more negative) objective value means a better solution. Later, real clients will submit problems like logistics and portfolio optimization.",
  footer: "Unofficial community project. Data from QMSScan.",
  footerFaucet: "Faucet",
  footerExplorer: "Explorer",

  // Charts
  chartObjective: "Solution quality per block",
  chartObjectiveHint: "QUBO objective ×10¹⁸ · lower is better",
  chartDifficulty: "Mining difficulty",

  // Deploy
  deployTitle: "Create your token",
  deployIntro: "Deploy your own ERC-20 on QMS Testnet in under a minute. No code needed.",
  connect: "Connect wallet",
  chooseWallet: "Choose your wallet",
  connected: "Connected",
  balance: "Balance",
  needQms: "Need test QMS for gas?",
  faucet: "Get it from the faucet",
  lowBalance: "Your balance is below the estimated deploy cost",
  getFaucet: "Get test QMS from the faucet",
  tokenName: "Token name",
  symbol: "Symbol",
  supply: "Total supply",
  supplyHint: "Whole tokens, minted to your wallet (18 decimals).",
  deploy: "Deploy token",
  deploying: "Deploying... confirm in your wallet",
  txSent: "Transaction sent",
  success: "Your token is live! 🎉",
  contract: "Contract",
  viewExplorer: "View on explorer",
  addWallet: "Add to wallet",
  another: "Create another",
  invalid: "Name up to 32 chars, symbol 1 to 11 letters or numbers, supply 1 to 10^15.",
  note: "Testnet only. Tokens have no monetary value.",
  wrongNetwork: "Your wallet is on another network. It will switch to QMS Testnet when you deploy.",

  // Deploy hataları (DeployErrorKey)
  noWallet: "No wallet found. Install MetaMask or Rabby.",
  connectRejected: "The connection request was cancelled in your wallet.",
  failed: "Deployment failed.",
  switchRejected: "The network switch was cancelled in your wallet. Switch to QMS Testnet to deploy your token.",
  txRejected: "The transaction was cancelled in your wallet. Nothing was deployed.",
  disconnected: "Your wallet was disconnected. Connect again to deploy.",
  insufficientFunds: "Not enough QMS to pay for gas.",
};

export type Dict = Record<keyof typeof en, string>;

// Dict tipi, TR'de eksik veya fazla anahtar olursa derlemeyi durdurur
const tr: Dict = {
  subtitle: "QMS Testnet için canlı Proof-of-Useful-Work paneli",
  languageLabel: "Dil",
  tabsLabel: "Bölümler",
  tabOverview: "Genel Bakış",
  tabCharts: "Grafikler",
  tabDeploy: "Deploy",
  latestBlock: "Son blok",
  avgBlockTime: "Ort. blok süresi",
  difficulty: "Zorluk",
  finalized: "Kesinleşen (son 40)",
  bestObjective: "En iyi QUBO sonucu",
  recentBlocks: "Son bloklar",
  block: "Blok",
  age: "Süre",
  objective: "QUBO sonucu",
  txs: "İşlem",
  status: "Durum",
  finalizedLabel: "Kesinleşti",
  pending: "Bekliyor",
  secondsUnit: "sn",
  ageSeconds: "sn önce",
  ageMinutes: "dk önce",
  ageHours: "sa önce",
  loading: "Canlı veri yükleniyor...",
  error: "Veri alınamadı. Birazdan tekrar denenecek.",
  whatTitle: "Useful work nedir?",
  whatBody:
    "QMS'te madenciler enerjiyi rastgele hash'lere harcamaz. Her blok, 1.024 değişkenli bir QUBO optimizasyon problemi çözer. Daha düşük (daha negatif) sonuç, daha iyi çözüm demektir. İleride gerçek müşteriler lojistik ve portföy optimizasyonu gibi problemler gönderecek.",
  footer: "Resmi olmayan topluluk projesi. Veriler QMSScan'den.",
  footerFaucet: "Faucet",
  footerExplorer: "Explorer",

  chartObjective: "Blok başına çözüm kalitesi",
  chartObjectiveHint: "QUBO sonucu ×10¹⁸ · düşük = daha iyi",
  chartDifficulty: "Madencilik zorluğu",

  deployTitle: "Token'ını oluştur",
  deployIntro: "QMS Testnet'te kendi ERC-20 token'ını bir dakikadan kısa sürede oluştur. Kod gerekmez.",
  connect: "Cüzdanı bağla",
  chooseWallet: "Cüzdanını seç",
  connected: "Bağlandı",
  balance: "Bakiye",
  needQms: "Gas için test QMS mi lazım?",
  faucet: "Faucet'ten al",
  lowBalance: "Bakiyen tahmini oluşturma maliyetinin altında",
  getFaucet: "Faucet'ten test QMS al",
  tokenName: "Token adı",
  symbol: "Sembol",
  supply: "Toplam arz",
  supplyHint: "Tam sayı, cüzdanına basılır (18 ondalık).",
  deploy: "Token'ı oluştur",
  deploying: "Oluşturuluyor... cüzdanında onayla",
  txSent: "İşlem gönderildi",
  success: "Token'ın yayında! 🎉",
  contract: "Kontrat",
  viewExplorer: "Explorer'da gör",
  addWallet: "Cüzdana ekle",
  another: "Yeni bir tane oluştur",
  invalid: "Ad en fazla 32 karakter, sembol 1 ile 11 harf veya rakam, arz 1 ile 10^15 arası.",
  note: "Sadece testnet. Token'ların parasal değeri yoktur.",
  wrongNetwork: "Cüzdanın başka bir ağda. Token oluştururken QMS Testnet'e geçilecek.",

  noWallet: "Cüzdan bulunamadı. MetaMask veya Rabby yükle.",
  connectRejected: "Bağlantı isteği cüzdanında iptal edildi.",
  failed: "Oluşturma başarısız oldu.",
  switchRejected: "Ağ değişikliği cüzdanında iptal edildi. Token oluşturmak için QMS Testnet'e geç.",
  txRejected: "İşlem cüzdanında iptal edildi. Hiçbir şey oluşturulmadı.",
  disconnected: "Cüzdan bağlantısı kesildi. Token oluşturmak için yeniden bağlan.",
  insufficientFunds: "Gas ödemek için yeterli QMS yok.",
};

export const dict: Record<Lang, Dict> = { en, tr };

export type DeployErrorKey =
  | "noWallet"
  | "connectRejected"
  | "failed"
  | "switchRejected"
  | "txRejected"
  | "disconnected"
  | "insufficientFunds";
