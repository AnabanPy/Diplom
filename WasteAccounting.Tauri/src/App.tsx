import { useCallback, useEffect, useState } from "react";

import { AppShell } from "./components/AppShell";
import { invalidateApiCache } from "./lib/api";
import { exitApplication } from "./lib/appExit";
import { preloadAppData } from "./lib/appPreload";
import { AuthProvider, useAuth } from "./lib/authContext";
import { ThemeProvider } from "./lib/themeContext";
import { LoginPage } from "./pages/LoginPage";
import { SplashPage } from "./pages/SplashPage";

type AppPhase = "splash" | "login" | "main";

function RootApp() {
  const { user } = useAuth();
  const [phase, setPhase] = useState<AppPhase>("splash");
  const [refreshToken, setRefreshToken] = useState(0);

  useEffect(() => {
    if (user) {
      setPhase("main");
    } else if (phase !== "splash") {
      setPhase("login");
    }
  }, [user, phase]);

  useEffect(() => {
    if (phase !== "main" || !user) return;
    invalidateApiCache();
    preloadAppData();
  }, [phase, user, refreshToken]);

  useEffect(() => {
    if (phase !== "main") return;
    const id = window.setInterval(() => setRefreshToken((v) => v + 1), 60000);
    return () => window.clearInterval(id);
  }, [phase]);

  const handleRefreshAll = useCallback(() => {
    invalidateApiCache();
    setRefreshToken((v) => v + 1);
  }, []);

  const handleExit = useCallback(() => {
    void exitApplication();
  }, []);

  if (phase === "splash") {
    return <SplashPage onReady={() => setPhase("login")} />;
  }

  if (!user) {
    return <LoginPage onExit={handleExit} />;
  }

  return <AppShell refreshToken={refreshToken} onRefreshAll={handleRefreshAll} />;
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <RootApp />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
