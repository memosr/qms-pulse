"use client";

import { useEffect, useState } from "react";
import {
  createPublicClient,
  createWalletClient,
  custom,
  type Address,
  type EIP1193Provider,
  type Hex,
  type WalletClient,
} from "viem";
import { qmsTestnet } from "viem/chains";
import token from "@/lib/simpleToken.json";
import type { Lang } from "@/lib/i18n";

declare global {
  interface Window {
    ethereum?: EIP1193Provider;
  }
}

// EIP-6963: tarayıcıdaki tüm cüzdanları bulmak için standart
type WalletMeta = { uuid: string; name: string; icon: string; rdns: string };
type WalletInfo = { info: WalletMeta; provider: EIP1193Provider };

const L = {
  en: {
    title: "Create your token",
    intro: "Deploy your own ERC-20 on QMS Testnet in under a minute. No code needed.",
    connect: "Connect wallet",
    chooseWallet: "Choose your wallet",
    connected: "Connected",
    needQms: "Need test QMS for gas?",
    faucet: "Get it from the faucet",
    name: "Token name",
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
    noWallet: "No wallet found. Install MetaMask or Rabby.",
    failed: "Deployment failed.",
    invalid: "Name up to 32 chars, symbol 1 to 11 letters or numbers, supply 1 to 10^15.",
    note: "Testnet only. Tokens have no monetary value.",
    wrongNetwork: "Your wallet is on another network. It will switch to QMS Testnet when you deploy.",
    switchRejected: "The network switch was cancelled in your wallet. Switch to QMS Testnet to deploy your token.",
    txRejected: "The transaction was cancelled in your wallet. Nothing was deployed.",
    disconnected: "Your wallet was disconnected. Connect again to deploy.",
  },
  tr: {
    title: "Token'ını oluştur",
    intro: "QMS Testnet'te kendi ERC-20 token'ını bir dakikadan kısa sürede oluştur. Kod gerekmez.",
    connect: "Cüzdanı bağla",
    chooseWallet: "Cüzdanını seç",
    connected: "Bağlandı",
    needQms: "Gas için test QMS mi lazım?",
    faucet: "Faucet'ten al",
    name: "Token adı",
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
    noWallet: "Cüzdan bulunamadı. MetaMask veya Rabby yükle.",
    failed: "Oluşturma başarısız oldu.",
    invalid: "Ad en fazla 32 karakter, sembol 1 ile 11 harf veya rakam, arz 1 ile 10^15 arası.",
    note: "Sadece testnet. Token'ların parasal değeri yoktur.",
    wrongNetwork: "Cüzdanın başka bir ağda. Token oluştururken QMS Testnet'e geçilecek.",
    switchRejected: "Ağ değişikliği cüzdanında iptal edildi. Token oluşturmak için QMS Testnet'e geç.",
    txRejected: "İşlem cüzdanında iptal edildi. Hiçbir şey oluşturulmadı.",
    disconnected: "Cüzdan bağlantısı kesildi. Token oluşturmak için yeniden bağlan.",
  },
} as const;

const EXPLORER = qmsTestnet.blockExplorers.default.url;
const MAX_SUPPLY = BigInt("1000000000000000");
const USER_REJECTED = 4001;
const UNKNOWN_CHAIN = 4902;
const INTERNAL_ERROR = -32603; // MetaMask mobil, bilinmeyen ağı bazen bu kodla bildirir

const errMsg = (e: unknown) =>
  (e as { shortMessage?: string }).shortMessage ?? (e instanceof Error ? e.message : String(e));

// viem hataları asıl RPC hatasını `cause` zincirinde taşır; ilk sayısal kodu bul
function rpcCode(e: unknown): number | undefined {
  let cur: unknown = e;
  for (let depth = 0; depth < 6 && cur && typeof cur === "object"; depth++) {
    const code = (cur as { code?: unknown }).code;
    if (typeof code === "number") return code;
    cur = (cur as { cause?: unknown }).cause;
  }
  return undefined;
}

const short = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;

// Sadece data:image URI'lerini göster; uzak URL'ler takip için kullanılabilir
const safeIcon = (icon: string) => (/^data:image\/[a-z0-9.+-]+[;,]/i.test(icon) ? icon : null);

// EIP-6963 duyurusu dışarıdan gelir; şeklini doğrulamadan kullanma
function isWalletInfo(d: unknown): d is WalletInfo {
  if (!d || typeof d !== "object") return false;
  const { info, provider } = d as { info?: Record<string, unknown>; provider?: { request?: unknown } };
  return (
    !!info &&
    typeof info.uuid === "string" &&
    typeof info.name === "string" &&
    typeof info.icon === "string" &&
    typeof info.rdns === "string" &&
    !!provider &&
    typeof provider.request === "function"
  );
}

function WalletIcon({ icon }: { icon: string }) {
  const src = safeIcon(icon);
  if (!src) return <span aria-hidden className="h-5 w-5 rounded bg-slate-700" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className="h-5 w-5" />;
}

export default function DeployToken({ lang }: { lang: Lang }) {
  const t = L[lang];
  const [wallets, setWallets] = useState<WalletInfo[]>([]);
  const [provider, setProvider] = useState<EIP1193Provider | null>(null);
  const [walletMeta, setWalletMeta] = useState<WalletMeta | null>(null);
  const [account, setAccount] = useState<Address | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [supply, setSupply] = useState("1000000");
  const [busy, setBusy] = useState(false);
  const [hash, setHash] = useState<Hex | null>(null);
  const [address, setAddress] = useState<Address | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Yüklü cüzdanları bul (MetaMask her zaman en başta)
  useEffect(() => {
    const onAnnounce = (e: Event) => {
      const d = (e as CustomEvent<unknown>).detail;
      if (!isWalletInfo(d)) return;
      setWallets((prev) => {
        if (prev.some((w) => w.info.uuid === d.info.uuid)) return prev;
        return [...prev, d].sort(
          (a, b) => Number(b.info.rdns === "io.metamask") - Number(a.info.rdns === "io.metamask")
        );
      });
    };
    window.addEventListener("eip6963:announceProvider", onAnnounce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    return () => window.removeEventListener("eip6963:announceProvider", onAnnounce);
  }, []);

  // Cüzdanda hesap veya ağ değişince arayüzü güncelle. Form girdilerine dokunulmaz.
  useEffect(() => {
    if (!provider || typeof provider.on !== "function") return;
    const dropConnection = () => {
      setAccount(null);
      setChainId(null);
      setProvider(null);
      setWalletMeta(null);
      setError(t.disconnected);
    };
    const onAccounts = (accounts: readonly Address[]) => {
      if (accounts.length === 0) dropConnection();
      else setAccount(accounts[0]);
    };
    const onChain = (id: string) => setChainId(Number(id));
    provider.on("accountsChanged", onAccounts);
    provider.on("chainChanged", onChain);
    provider.on("disconnect", dropConnection);
    return () => {
      provider.removeListener("accountsChanged", onAccounts);
      provider.removeListener("chainChanged", onChain);
      provider.removeListener("disconnect", dropConnection);
    };
  }, [provider, t.disconnected]);

  const clients = (p?: EIP1193Provider) => {
    const prov = p ?? provider ?? window.ethereum;
    if (!prov) throw new Error(t.noWallet);
    const transport = custom(prov);
    return {
      wallet: createWalletClient({ chain: qmsTestnet, transport }),
      pub: createPublicClient({ chain: qmsTestnet, transport }),
    };
  };

  // Ağ ekleme yalnızca cüzdan QMS Testnet'i tanımıyorsa denenir; ret durumunda net mesaj
  const ensureChain = async (wallet: WalletClient) => {
    try {
      await wallet.switchChain({ id: qmsTestnet.id });
    } catch (e) {
      const code = rpcCode(e);
      if (code === USER_REJECTED) throw new Error(t.switchRejected);
      if (code !== UNKNOWN_CHAIN && code !== INTERNAL_ERROR) throw e;
      try {
        await wallet.addChain({ chain: qmsTestnet });
        await wallet.switchChain({ id: qmsTestnet.id });
      } catch (addErr) {
        if (rpcCode(addErr) === USER_REJECTED) throw new Error(t.switchRejected);
        throw addErr;
      }
    }
    setChainId(qmsTestnet.id);
  };

  const supplyOk = /^\d+$/.test(supply) && BigInt(supply) > BigInt(0) && BigInt(supply) <= MAX_SUPPLY;
  const valid =
    name.trim().length > 0 && name.trim().length <= 32 && /^[A-Za-z0-9]{1,11}$/.test(symbol) && supplyOk;

  const connect = async (w?: WalletInfo) => {
    setError(null);
    try {
      const p = w?.provider ?? window.ethereum;
      const { wallet } = clients(p);
      const [addr] = await wallet.requestAddresses();
      setProvider(p ?? null);
      setWalletMeta(w?.info ?? null);
      setAccount(addr);
      setChainId(await wallet.getChainId());
      // Ağ değişimi reddedilse de bağlantı kalır; deploy sırasında tekrar sorulur
      await ensureChain(wallet);
    } catch (e) {
      setError(errMsg(e));
    }
  };

  const deploy = async () => {
    if (!account || !valid) return;
    setError(null);
    setBusy(true);
    setHash(null);
    setAddress(null);
    try {
      const { wallet, pub } = clients();
      // Cüzdanda hesap değişmiş olabilir: güncel hesabı oku
      const [from] = await wallet.getAddresses();
      if (!from) throw new Error(t.disconnected);
      setAccount(from);
      await ensureChain(wallet);
      const h = await wallet.deployContract({
        abi: token.abi,
        bytecode: token.bytecode as Hex,
        args: [name.trim(), symbol.toUpperCase(), BigInt(supply)],
        account: from,
        chain: qmsTestnet,
      });
      setHash(h);
      const receipt = await pub.waitForTransactionReceipt({ hash: h });
      if (receipt.status !== "success" || !receipt.contractAddress) throw new Error(t.failed);
      setAddress(receipt.contractAddress);
    } catch (e) {
      setError(rpcCode(e) === USER_REJECTED ? t.txRejected : errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const addToWallet = async () => {
    if (!address) return;
    try {
      const { wallet } = clients();
      await wallet.watchAsset({
        type: "ERC20",
        options: { address, symbol: symbol.toUpperCase(), decimals: 18 },
      });
    } catch (e) {
      if (rpcCode(e) !== USER_REJECTED) setError(errMsg(e));
    }
  };

  const reset = () => {
    setName("");
    setSymbol("");
    setSupply("1000000");
    setHash(null);
    setAddress(null);
    setError(null);
  };

  const input =
    "mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-cyan-500";
  const wrongNetwork = account !== null && chainId !== null && chainId !== qmsTestnet.id;

  return (
    <section className="mx-auto max-w-xl rounded-xl border border-slate-800 bg-slate-900 p-6">
      <h2 className="text-xl font-semibold">{t.title}</h2>
      <p className="mt-1 text-sm text-slate-400">{t.intro}</p>

      <div className="mt-5">
        {account ? (
          <span className="inline-block rounded-lg bg-emerald-950 px-3 py-2 text-sm text-emerald-300">
            {t.connected}
            {walletMeta ? ` (${walletMeta.name})` : ""}: {short(account)}
          </span>
        ) : wallets.length > 0 ? (
          <div>
            <p className="mb-2 text-sm text-slate-300">{t.chooseWallet}</p>
            <div className="flex flex-wrap gap-2">
              {wallets.map((w) => (
                <button
                  key={w.info.uuid}
                  onClick={() => connect(w)}
                  className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm hover:border-cyan-500 hover:bg-slate-800"
                >
                  <WalletIcon icon={w.info.icon} />
                  {w.info.name}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <button
            onClick={() => connect()}
            className="rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400"
          >
            {t.connect}
          </button>
        )}
        {wrongNetwork && <p className="mt-3 text-sm text-amber-400">{t.wrongNetwork}</p>}
        <a
          href="https://faucet.testnet.qms.finance"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 block text-sm text-cyan-400 hover:underline"
        >
          {t.needQms} {t.faucet} ↗
        </a>
      </div>

      {address ? (
        <div className="mt-6 rounded-lg border border-emerald-800 bg-emerald-950/50 p-4">
          <p className="font-semibold text-emerald-300">{t.success}</p>
          <p className="mt-2 break-all font-mono text-sm">
            {t.contract}: {address}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={`${EXPLORER}/address/${address}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800"
            >
              {t.viewExplorer} ↗
            </a>
            <button
              onClick={addToWallet}
              className="flex items-center gap-2 rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800"
            >
              {walletMeta && <WalletIcon icon={walletMeta.icon} />}
              {t.addWallet}
            </button>
            <button onClick={reset} className="rounded-lg px-3 py-2 text-sm text-slate-400 hover:text-slate-200">
              {t.another}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          <label className="block text-sm">
            {t.name}
            <input className={input} value={name} maxLength={32} placeholder="My Token" onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block text-sm">
            {t.symbol}
            <input
              className={input}
              value={symbol}
              maxLength={11}
              placeholder="MYT"
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
            />
          </label>
          <label className="block text-sm">
            {t.supply}
            <input className={input} value={supply} inputMode="numeric" onChange={(e) => setSupply(e.target.value.trim())} />
            <span className="mt-1 block text-xs text-slate-500">{t.supplyHint}</span>
          </label>

          {!valid && (name || symbol) && <p className="text-xs text-amber-400">{t.invalid}</p>}

          <button
            onClick={deploy}
            disabled={!account || !valid || busy}
            className="w-full rounded-lg bg-cyan-500 py-3 font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? t.deploying : t.deploy}
          </button>

          {hash && (
            <p className="text-xs text-slate-400">
              {t.txSent}:{" "}
              <a href={`${EXPLORER}/tx/${hash}`} target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">
                {short(hash)} ↗
              </a>
            </p>
          )}
        </div>
      )}

      {error && <p className="mt-4 break-words rounded-lg bg-red-950 p-3 text-sm text-red-300">{error}</p>}

      <p className="mt-6 text-center text-xs text-slate-500">{t.note}</p>
    </section>
  );
}
