import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { Lang } from "@/lib/i18n";

const STORAGE_KEY = "qms-pulse.lang";
const DEFAULT_LANG: Lang = "en";

const listeners = new Set<() => void>();
// localStorage kullanılamıyorsa (gizli pencere, engellenmiş site verisi) seçim bellekte kalır
let memoryLang: Lang | null = null;

const isLang = (v: unknown): v is Lang => v === "en" || v === "tr";

function readLang(): Lang {
  if (memoryLang) return memoryLang;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return isLang(stored) ? stored : DEFAULT_LANG;
  } catch {
    return DEFAULT_LANG;
  }
}

function subscribe(onChange: () => void) {
  // Başka bir sekmede dil değişirse bu sekme de güncellensin
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    memoryLang = null;
    onChange();
  };
  listeners.add(onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

// Sunucuda ve hydration sırasında "en"; ardından kayıtlı dile geçer (hydration uyuşmazlığı olmaz)
export function useLang(): [Lang, (lang: Lang) => void] {
  const lang = useSyncExternalStore(subscribe, readLang, () => DEFAULT_LANG);

  const setLang = useCallback((next: Lang) => {
    memoryLang = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // kaydedilemedi: bu oturum için bellekteki seçim yeterli
    }
    listeners.forEach((notify) => notify());
  }, []);

  // Ekran okuyucular ve tarayıcı çevirisi için <html lang> seçili dili göstersin
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return [lang, setLang];
}
