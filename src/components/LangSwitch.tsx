import type { Lang } from "@/lib/i18n";
import { focusRing } from "@/lib/ui";

const LANGS: Lang[] = ["en", "tr"];

type Props = { lang: Lang; setLang: (lang: Lang) => void; label: string };

export default function LangSwitch({ lang, setLang, label }: Props) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 rounded-lg border border-slate-700 p-1 text-sm">
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={lang === l}
          onClick={() => setLang(l)}
          className={`rounded-md px-3 py-1 ${focusRing} ${lang === l ? "bg-cyan-500 text-slate-950" : "text-slate-300 hover:text-white"}`}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
