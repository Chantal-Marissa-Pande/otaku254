import { useEffect, useState } from "react";

interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }>; }

const DISMISS_KEY = "otaku-install-dismissed";

/**
 * "Add Otaku254 to your home screen" card. Android/Chrome get a one-tap Install
 * button; iPhone Safari gets the Share → Add to Home Screen steps. Hidden once
 * installed, inside the Android app, or after "Not now" (for 30 days).
 */
export default function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [showIos, setShowIos] = useState(false);
  const [hidden, setHidden] = useState(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    const nativeApp = location.hostname === "localhost" || location.protocol === "capacitor:";
    if (standalone || nativeApp) return true;
    try { return Date.now() - Number(localStorage.getItem(DISMISS_KEY) || 0) < 30 * 24 * 60 * 60 * 1000; } catch { return true; }
  });

  useEffect(() => {
    if (hidden) return;
    const onPrompt = (event: Event) => { event.preventDefault(); setInstallEvent(event as InstallEvent); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    const ua = navigator.userAgent;
    // iPhone/iPad Safari has no install prompt, so show the manual steps after a short read.
    const isIosSafari = /iphone|ipad|ipod/i.test(ua) && /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
    const timer = isIosSafari ? window.setTimeout(() => setShowIos(true), 20000) : undefined;
    const onInstalled = () => setHidden(true);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); window.clearTimeout(timer); };
  }, [hidden]);

  if (hidden || (!installEvent && !showIos)) return null;

  const dismiss = () => { try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* storage blocked */ } setHidden(true); };
  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice.catch(() => null);
    setInstallEvent(null);
    setHidden(true);
  };

  return <div role="dialog" aria-label="Install Otaku254" className="fixed bottom-4 left-4 z-40 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-2xl border border-[var(--otaku-border)] bg-[var(--otaku-surface)] p-3 pr-4 shadow-2xl sm:max-w-sm">
    <img src="/icons/icon-192.png" alt="" className="h-11 w-11 shrink-0 rounded-xl" />
    <div className="min-w-0 text-sm">
      <p className="font-bold">Get Otaku254 on your home screen</p>
      {installEvent
        ? <p className="text-[var(--otaku-muted)]">Opens like an app. Free, no app store.</p>
        : <p className="text-[var(--otaku-muted)]">Tap Share <span aria-hidden="true">⎋</span> then "Add to Home Screen".</p>}
      <div className="mt-2 flex gap-3">
        {installEvent && <button onClick={install} className="font-bold text-[var(--otaku-accent)]">Install</button>}
        <button onClick={dismiss} className="text-[var(--otaku-muted)]">Not now</button>
      </div>
    </div>
  </div>;
}
