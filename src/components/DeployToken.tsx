"use client";

import { useEffect, useState } from "react";
import {
  createPublicClient,
  createWalletClient,
  custom,
  isAddressEqual,
  parseEventLogs,
  type Address,
  type EIP1193Provider,
  type Hex,
  type TransactionReceipt,
  type WalletClient,
} from "viem";
import { qmsTestnet } from "viem/chains";
import type { Dict, Lang } from "@/lib/i18n";
import { EXPLORER_URL, FAUCET_URL } from "@/lib/chain";
import { formatQms } from "@/lib/format";
import { focusRing } from "@/lib/ui";
import { FACTORY_ABI, FACTORY_ADDRESS, MAX_SUPPLY } from "@/lib/factory";
import {
  INTERNAL_ERROR,
  KeyedError,
  UNKNOWN_CHAIN,
  USER_REJECTED,
  isWalletInfo,
  rpcCode,
  toUiError,
  type UiError,
  type WalletInfo,
  type WalletMeta,
} from "@/lib/wallet";
import { useDeployFunds } from "@/hooks/useDeployFunds";
import { useFactoryStats } from "@/hooks/useFactoryStats";
import { useFinality } from "@/hooks/useFinality";
import FactoryStatsLine from "@/components/FactoryStatsLine";
import FinalitySteps from "@/components/FinalitySteps";
import WalletIcon from "@/components/WalletIcon";

declare global {
  interface Window {
    ethereum?: EIP1193Provider;
  }
}

const short = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;
const input =
  "mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-cyan-500 aria-invalid:border-amber-500";

// Yeni token'ın adresi, factory'nin bu işlemde yaydığı TokenCreated event'inden okunur
function createdToken(receipt: TransactionReceipt, creator: Address): Address | null {
  const [created] = parseEventLogs({ abi: FACTORY_ABI, eventName: "TokenCreated", logs: receipt.logs }).filter(
    (log) => isAddressEqual(log.address, FACTORY_ADDRESS) && isAddressEqual(log.args.creator, creator)
  );
  return created?.args.token ?? null;
}

function FaucetLink({ label, className }: { label: string; className: string }) {
  return (
    <a href={FAUCET_URL} target="_blank" rel="noopener noreferrer" className={`${className} ${focusRing}`}>
      {label} ↗
    </a>
  );
}

export default function DeployToken({ t, lang }: { t: Dict; lang: Lang }) {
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
  const [error, setError] = useState<UiError | null>(null);
  const [fundsVersion, setFundsVersion] = useState(0);
  const [includedBlock, setIncludedBlock] = useState<bigint | null>(null);

  const { balance, cost } = useDeployFunds(account, chainId, fundsVersion);
  const finality = useFinality(includedBlock);
  const factoryStats = useFactoryStats(fundsVersion);
  const lowBalance = balance !== null && cost !== null && balance < cost;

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
      setError({ key: "disconnected" });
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
  }, [provider]);

  const clients = (p?: EIP1193Provider) => {
    const prov = p ?? provider ?? window.ethereum;
    if (!prov) throw new KeyedError("noWallet");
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
      if (code === USER_REJECTED) throw new KeyedError("switchRejected");
      if (code !== UNKNOWN_CHAIN && code !== INTERNAL_ERROR) throw e;
      try {
        await wallet.addChain({ chain: qmsTestnet });
        await wallet.switchChain({ id: qmsTestnet.id });
      } catch (addErr) {
        if (rpcCode(addErr) === USER_REJECTED) throw new KeyedError("switchRejected");
        throw addErr;
      }
    }
    setChainId(qmsTestnet.id);
  };

  const supplyOk = /^\d+$/.test(supply) && BigInt(supply) > BigInt(0) && BigInt(supply) <= MAX_SUPPLY;
  const valid =
    name.trim().length > 0 && name.trim().length <= 32 && /^[A-Za-z0-9]{1,11}$/.test(symbol) && supplyOk;
  const showInvalid = !valid && (name !== "" || symbol !== "");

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
      setError(toUiError(e, "connectRejected"));
    }
  };

  const deploy = async () => {
    if (!account || !valid || lowBalance) return;
    setError(null);
    setBusy(true);
    setHash(null);
    setAddress(null);
    setIncludedBlock(null);
    try {
      const { wallet, pub } = clients();
      // Cüzdanda hesap değişmiş olabilir: güncel hesabı oku
      const [from] = await wallet.getAddresses();
      if (!from) throw new KeyedError("disconnected");
      setAccount(from);
      await ensureChain(wallet);
      const h = await wallet.writeContract({
        address: FACTORY_ADDRESS,
        abi: FACTORY_ABI,
        functionName: "createToken",
        args: [name.trim(), symbol.toUpperCase(), BigInt(supply)],
        account: from,
        chain: qmsTestnet,
      });
      setHash(h);
      const receipt = await pub.waitForTransactionReceipt({ hash: h });
      const token = receipt.status === "success" ? createdToken(receipt, from) : null;
      if (!token) throw new KeyedError("failed");
      setAddress(token);
      setIncludedBlock(receipt.blockNumber);
    } catch (e) {
      setError(toUiError(e, "txRejected"));
    } finally {
      setBusy(false);
      setFundsVersion((v) => v + 1); // gas harcandı (veya hata alındı): bakiyeyi ve sayaçları yenile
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
      if (rpcCode(e) !== USER_REJECTED) setError(toUiError(e));
    }
  };

  const reset = () => {
    setName("");
    setSymbol("");
    setSupply("1000000");
    setHash(null);
    setAddress(null);
    setIncludedBlock(null);
    setError(null);
  };

  const wrongNetwork = account !== null && chainId !== null && chainId !== qmsTestnet.id;

  return (
    <section className="mx-auto max-w-xl rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
      <h2 className="text-xl font-semibold">{t.deployTitle}</h2>
      <p className="mt-1 text-sm text-slate-400">{t.deployIntro}</p>
      <FactoryStatsLine stats={factoryStats} t={t} lang={lang} />

      <div className="mt-5 space-y-3">
        {account ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-lg bg-emerald-950 px-3 py-2 text-emerald-300">
              {t.connected}
              {walletMeta ? ` (${walletMeta.name})` : ""}: {short(account)}
            </span>
            {balance !== null && (
              <span className="text-slate-300">
                {t.balance}: <span className="font-mono">{formatQms(balance, lang)} QMS</span>
              </span>
            )}
          </div>
        ) : wallets.length > 0 ? (
          <div>
            <p className="mb-2 text-sm text-slate-300">{t.chooseWallet}</p>
            <div className="flex flex-wrap gap-2">
              {wallets.map((w) => (
                <button
                  key={w.info.uuid}
                  type="button"
                  onClick={() => connect(w)}
                  className={`flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm hover:border-cyan-500 hover:bg-slate-800 ${focusRing}`}
                >
                  <WalletIcon icon={w.info.icon} />
                  {w.info.name}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => connect()}
            className={`rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400 ${focusRing}`}
          >
            {t.connect}
          </button>
        )}

        {wrongNetwork && <p className="text-sm text-amber-400">{t.wrongNetwork}</p>}

        {lowBalance && cost !== null ? (
          <div role="status" className="rounded-lg border border-amber-700 bg-amber-950/50 p-3 text-sm">
            <p className="text-amber-200">
              {t.lowBalance} (~{formatQms(cost, lang)} QMS).
            </p>
            <FaucetLink
              label={t.getFaucet}
              className="mt-2 inline-block rounded-lg bg-amber-400 px-3 py-2 font-semibold text-slate-950 hover:bg-amber-300"
            />
          </div>
        ) : (
          <p className="text-sm">
            <span className="text-slate-400">{t.needQms} </span>
            <FaucetLink label={t.faucet} className="text-cyan-400 hover:underline" />
          </p>
        )}
      </div>

      {address ? (
        <div className="mt-6 rounded-lg border border-emerald-800 bg-emerald-950/50 p-4">
          <p className="font-semibold text-emerald-300">{t.success}</p>
          <p className="mt-2 break-all font-mono text-sm">
            {t.contract}: {address}
          </p>
          {includedBlock !== null && <FinalitySteps block={includedBlock} status={finality} t={t} lang={lang} />}
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={`${EXPLORER_URL}/address/${address}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800 ${focusRing}`}
            >
              {t.viewExplorer} ↗
            </a>
            <button
              type="button"
              onClick={addToWallet}
              className={`flex items-center gap-2 rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800 ${focusRing}`}
            >
              {walletMeta && <WalletIcon icon={walletMeta.icon} />}
              {t.addWallet}
            </button>
            <button
              type="button"
              onClick={reset}
              className={`rounded-lg px-3 py-2 text-sm text-slate-400 hover:text-slate-200 ${focusRing}`}
            >
              {t.another}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          <label className="block text-sm">
            {t.tokenName}
            <input
              className={input}
              value={name}
              maxLength={32}
              placeholder="My Token"
              aria-invalid={showInvalid && (name.trim().length === 0 || name.trim().length > 32)}
              aria-describedby={showInvalid ? "deploy-invalid" : undefined}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="block text-sm">
            {t.symbol}
            <input
              className={input}
              value={symbol}
              maxLength={11}
              placeholder="MYT"
              autoCapitalize="characters"
              aria-invalid={showInvalid && !/^[A-Za-z0-9]{1,11}$/.test(symbol)}
              aria-describedby={showInvalid ? "deploy-invalid" : undefined}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
            />
          </label>
          <label className="block text-sm">
            {t.supply}
            <input
              className={input}
              value={supply}
              inputMode="numeric"
              aria-invalid={!supplyOk}
              aria-describedby="deploy-supply-hint"
              onChange={(e) => setSupply(e.target.value.trim())}
            />
            <span id="deploy-supply-hint" className="mt-1 block text-xs text-slate-400">
              {t.supplyHint}
            </span>
          </label>

          {showInvalid && (
            <p id="deploy-invalid" className="text-xs text-amber-400">
              {t.invalid}
            </p>
          )}

          <button
            type="button"
            onClick={deploy}
            disabled={!account || !valid || busy || lowBalance}
            className={`w-full rounded-lg bg-cyan-500 py-3 font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
          >
            {busy ? t.deploying : t.deploy}
          </button>

          {hash && (
            <p className="text-xs text-slate-400">
              {t.txSent}:{" "}
              <a
                href={`${EXPLORER_URL}/tx/${hash}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`text-cyan-400 hover:underline ${focusRing}`}
              >
                {short(hash)} ↗
              </a>
            </p>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="mt-4 break-words rounded-lg bg-red-950 p-3 text-sm text-red-300">
          {"key" in error ? t[error.key] : error.raw}
          {"key" in error && error.key === "insufficientFunds" && (
            <>
              {" "}
              <FaucetLink label={t.getFaucet} className="font-semibold text-red-200 underline" />
            </>
          )}
        </div>
      )}

      <p className="mt-6 text-center text-xs text-slate-400">{t.note}</p>
    </section>
  );
}
