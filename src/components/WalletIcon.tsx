import { safeIcon } from "@/lib/wallet";

export default function WalletIcon({ icon }: { icon: string }) {
  const src = safeIcon(icon);
  if (!src) return <span aria-hidden className="h-5 w-5 rounded bg-slate-700" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className="h-5 w-5" />;
}
