import { Moon, Sun } from "lucide-react";

import { useTheme } from "../lib/themeContext";
import { Button } from "./ui/button";

interface ThemeToggleProps {
  compact?: boolean;
}

export function ThemeToggle({ compact }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  if (compact) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        title={isDark ? "Светлая тема" : "Тёмная тема"}
        onClick={toggleTheme}
        className="gap-2"
      >
        {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
        {isDark ? "Светлая" : "Тёмная"}
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      title={isDark ? "Светлая тема" : "Тёмная тема"}
      onClick={toggleTheme}
      className="gap-2"
    >
      {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
      {isDark ? "Светлая тема" : "Тёмная тема"}
    </Button>
  );
}
