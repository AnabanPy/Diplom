import { useState, type FormEvent } from "react";
import { LogOut } from "lucide-react";

import { ThemeToggle } from "../components/ThemeToggle";
import { Button } from "../components/ui/button";
import { useAuth } from "../lib/authContext";

interface LoginPageProps {
  onExit?: () => void;
}

export function LoginPage({ onExit }: LoginPageProps) {
  const { signIn, loading } = useAuth();
  const [loginInput, setLoginInput] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [exiting, setExiting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const message = await signIn(loginInput, password);
    if (message) setError(message);
  }

  return (
    <div className="relative flex h-screen overflow-hidden items-center justify-center bg-ref-page px-4">
      <div className="login-orb-a pointer-events-none absolute -left-24 top-16 size-72 rounded-full blur-3xl" />
      <div className="login-orb-b pointer-events-none absolute -right-16 bottom-10 size-96 rounded-full blur-3xl" />

      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>

      <div className="relative w-full max-w-md rounded-3xl border border-ref-card-border bg-ref-workspace/95 p-8 shadow-ref">
        <div className="gradient-hero -mx-8 -mt-8 mb-6 rounded-t-3xl px-8 py-7 text-white shadow-[0_10px_28px_rgba(155,111,212,0.3)]">
          <p className="text-sm uppercase tracking-[0.18em] text-white/80">EcoDesk</p>
          <h1 className="mt-1 text-3xl font-bold">Вход в систему</h1>
          <p className="mt-2 text-base text-white/85">Умный учёт отходов</p>
        </div>

        <form className="space-y-4" onSubmit={(e) => void handleSubmit(e)}>
          <label className="block space-y-1.5 text-base">
            <span className="font-medium text-ref-heading">Логин</span>
            <input
              className="input-ref"
              type="text"
              autoComplete="username"
              placeholder="email@example.com"
              value={loginInput}
              onChange={(e) => setLoginInput(e.target.value)}
              disabled={loading}
            />
          </label>

          <label className="block space-y-1.5 text-base">
            <span className="font-medium text-ref-heading">Пароль</span>
            <input
              className="input-ref"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
            />
          </label>

          {error && (
            <p className="alert-error rounded-xl px-3 py-2 text-base">{error}</p>
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Вход..." : "Войти в систему"}
          </Button>
        </form>

        {onExit && (
          <Button
            type="button"
            variant="ghost"
            className="mt-4 w-full"
            disabled={exiting || loading}
            onClick={() => {
              setExiting(true);
              onExit();
            }}
          >
            <LogOut className="size-4" />
            {exiting ? "Завершение..." : "Выйти из программы"}
          </Button>
        )}
      </div>
    </div>
  );
}
