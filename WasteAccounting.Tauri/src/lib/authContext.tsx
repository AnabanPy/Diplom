import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { getCurrentUser, invalidateApiCache, login, setApiToken } from "./api";
import { normalizeLogin, normalizePassword } from "./credentials";
import { normalizeRole, type TabKey } from "./rolePermissions";
import type { SessionUser } from "../types/api";

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  globalSearch: string;
  setGlobalSearch: (value: string) => void;
  pendingTab: TabKey | null;
  setPendingTab: (tab: TabKey | null) => void;
  signIn: (loginInput: string, passwordInput: string) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [pendingTab, setPendingTab] = useState<TabKey | null>(null);

  const signIn = useCallback(async (loginInput: string, passwordInput: string) => {
    const email = normalizeLogin(loginInput);
    const password = normalizePassword(passwordInput);

    if (!email || !password) {
      return "Введите логин и пароль";
    }

    setLoading(true);
    try {
      const loginData = await login(email, password);
      if (!loginData?.access_token) {
        return "Неверный логин или пароль. Проверьте данные и попробуйте снова.";
      }

      const profile = await getCurrentUser();
      const role = normalizeRole(profile?.role ?? loginData.role ?? "");

      setUser({
        login: email,
        fullName: profile?.full_name ?? loginData.full_name ?? email.split("@")[0],
        role,
      });
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "Ошибка входа";
    } finally {
      setLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await setApiToken(null);
    invalidateApiCache();
    setUser(null);
    setGlobalSearch("");
    setPendingTab(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      globalSearch,
      setGlobalSearch,
      pendingTab,
      setPendingTab,
      signIn,
      signOut,
    }),
    [user, loading, globalSearch, pendingTab, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
