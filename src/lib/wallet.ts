import { BaseError, InsufficientFundsError, type EIP1193Provider } from "viem";
import type { DeployErrorKey } from "@/lib/i18n";

// EIP-6963: tarayıcıdaki tüm cüzdanları bulmak için standart
export type WalletMeta = { uuid: string; name: string; icon: string; rdns: string };
export type WalletInfo = { info: WalletMeta; provider: EIP1193Provider };

export const USER_REJECTED = 4001;
export const UNKNOWN_CHAIN = 4902;
export const INTERNAL_ERROR = -32603; // MetaMask mobil, bilinmeyen ağı bazen bu kodla bildirir

// Ekranda metin yerine anahtar saklanır; dil değişince hata da yeni dile geçer
export type UiError = { key: DeployErrorKey } | { raw: string };

export class KeyedError extends Error {
  readonly key: DeployErrorKey;
  constructor(key: DeployErrorKey) {
    super(key);
    this.key = key;
  }
}

const errText = (e: unknown): string =>
  (e as { shortMessage?: string }).shortMessage ?? (e instanceof Error ? e.message : String(e));

// viem hataları asıl RPC hatasını `cause` zincirinde taşır; ilk sayısal kodu bul
export function rpcCode(e: unknown): number | undefined {
  let cur: unknown = e;
  for (let depth = 0; depth < 6 && cur && typeof cur === "object"; depth++) {
    const code = (cur as { code?: unknown }).code;
    if (typeof code === "number") return code;
    cur = (cur as { cause?: unknown }).cause;
  }
  return undefined;
}

function isInsufficientFunds(e: unknown): boolean {
  if (e instanceof BaseError && e.walk((x) => x instanceof InsufficientFundsError)) return true;
  return /insufficient funds/i.test(errText(e));
}

// Bilinen hataları anahtara çevirir; cüzdanın kendi mesajı ise olduğu gibi gösterilir
export function toUiError(e: unknown, rejectedKey?: DeployErrorKey): UiError {
  if (e instanceof KeyedError) return { key: e.key };
  if (isInsufficientFunds(e)) return { key: "insufficientFunds" };
  if (rejectedKey && rpcCode(e) === USER_REJECTED) return { key: rejectedKey };
  return { raw: errText(e) };
}

// Sadece data:image URI'lerini göster; uzak URL'ler takip için kullanılabilir
export const safeIcon = (icon: string): string | null =>
  /^data:image\/[a-z0-9.+-]+[;,]/i.test(icon) ? icon : null;

// EIP-6963 duyurusu dışarıdan gelir; şeklini doğrulamadan kullanma
export function isWalletInfo(d: unknown): d is WalletInfo {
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
