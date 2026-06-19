import { invoke } from "@tauri-apps/api/core";

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/** Полное завершение приложения (не только закрытие окна WebView). */
export async function exitApplication(): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("exit_app");
    return;
  }

  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await getCurrentWindow().destroy();
  } catch {
    window.close();
  }
}
