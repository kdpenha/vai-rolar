import { useEffect, useState, useCallback } from "react";

// Tipo do evento `beforeinstallprompt` (ainda não está no lib.dom padrão do TS).
// É disparado por navegadores baseados em Chromium (Android/Chrome, Edge) quando o
// app é "instalável"; guardamos o evento para disparar o diálogo nativo sob demanda.
interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt: () => Promise<void>;
}

// Detecta se o app já está rodando "instalado" (em janela standalone):
// - display-mode standalone cobre Android/desktop;
// - navigator.standalone cobre o iOS (Safari adicionado à tela inicial).
function isRunningStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const mql = window.matchMedia?.("(display-mode: standalone)").matches;
  const iosStandalone = (window.navigator as unknown as { standalone?: boolean }).standalone;
  return Boolean(mql || iosStandalone);
}

// Detecta iOS (iPhone/iPad). O Safari NÃO dispara `beforeinstallprompt`, então nele
// a instalação é manual (Compartilhar → Adicionar à Tela de Início); por isso o botão
// precisa saber diferenciar e mostrar instruções em vez do diálogo nativo.
function isIOSDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const iOS = /iphone|ipad|ipod/i.test(ua);
  // iPadOS recente se identifica como "Macintosh" mas com touch — cobre esse caso.
  const iPadOS = /macintosh/i.test(ua) && "ontouchend" in document;
  return iOS || iPadOS;
}

/**
 * Hook que centraliza a lógica de "instalar o app" (PWA).
 *
 * Retorna:
 * - `canInstall`: true quando o navegador ofereceu o diálogo nativo (Android/Chrome).
 * - `isIOS`: true no iPhone/iPad (onde a instalação é manual).
 * - `installed`: true quando o app já está rodando instalado (esconde o botão).
 * - `promptInstall()`: dispara o diálogo nativo de instalação (no Android/Chrome).
 */
export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState<boolean>(isRunningStandalone());
  const [isIOS] = useState<boolean>(isIOSDevice());

  useEffect(() => {
    // Guarda o evento quando o navegador sinaliza que o app é instalável.
    const onBeforeInstall = (e: Event) => {
      e.preventDefault(); // impede o mini-banner padrão; usamos nosso próprio botão
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    // Quando o app é instalado, some com o botão e descarta o evento guardado.
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // Dispara o diálogo nativo de instalação e limpa o evento (só pode ser usado uma vez).
  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  }, [deferredPrompt]);

  return {
    canInstall: !installed && !!deferredPrompt,
    isIOS: !installed && isIOS,
    installed,
    promptInstall,
  };
}
