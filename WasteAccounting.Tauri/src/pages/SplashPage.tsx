import { useEffect, useState } from "react";

import { getHealth } from "../lib/api";
import { preloadFkkoCatalog } from "../lib/fkkoCatalog";
import { Skeleton } from "../components/ui/skeleton";

interface SplashPageProps {
  onReady: () => void;
}

export function SplashPage({ onReady }: SplashPageProps) {
  const [status, setStatus] = useState("Подключение к серверу...");

  useEffect(() => {
    let active = true;
    void (async () => {
      void preloadFkkoCatalog();
      try {
        await getHealth();
        if (active) setStatus("Система доступна");
      } catch {
        if (active) setStatus("Сервер недоступен — проверьте подключение к интернету");
      }
      await new Promise((r) => setTimeout(r, 1200));
      if (active) onReady();
    })();
    return () => {
      active = false;
    };
  }, [onReady]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-ref-page">
      <div className="gradient-hero w-full max-w-md rounded-3xl p-8 text-center text-white shadow-[0_16px_40px_rgba(155,111,212,0.35)]">
        <p className="text-base uppercase tracking-[0.2em] text-white/80">EcoDesk</p>
        <h1 className="mt-2 text-4xl font-bold">Учёт отходов</h1>
        <p className="mt-4 text-base text-white/90">{status}</p>
        <Skeleton className="mx-auto mt-6 h-2 w-48 bg-white/25" />
      </div>
    </div>
  );
}
