import { useState } from "react";
import { Download, Share, Plus } from "lucide-react";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "./ui/dialog";
import { usePwaInstall } from "@/hooks/usePwaInstall";

/**
 * Botão "Instalar app" (PWA).
 *
 * Comportamento por plataforma:
 * - Android/Chrome/Edge: ao clicar, abre o diálogo NATIVO de instalação do sistema
 *   (via `beforeinstallprompt` capturado no hook). É o jeito mais simples pro usuário.
 * - iPhone/iPad (Safari): não existe diálogo nativo, então o botão abre um modal com
 *   o passo a passo (Compartilhar → Adicionar à Tela de Início).
 * - App já instalado (standalone): não renderiza nada.
 */
export default function InstallButton() {
  const { canInstall, isIOS, promptInstall } = usePwaInstall();
  const [showIOSHelp, setShowIOSHelp] = useState(false);

  // Android/Chrome: botão que dispara o diálogo nativo direto.
  if (canInstall) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5"
        onClick={promptInstall}
      >
        <Download className="h-4 w-4" />
        Instalar
      </Button>
    );
  }

  // iPhone/iPad: botão que abre as instruções (Safari não tem instalação automática).
  if (isIOS) {
    return (
      <>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={() => setShowIOSHelp(true)}
        >
          <Download className="h-4 w-4" />
          Instalar
        </Button>

        <Dialog open={showIOSHelp} onOpenChange={setShowIOSHelp}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Instalar no iPhone</DialogTitle>
              <DialogDescription>
                O Safari não instala sozinho. Siga dois passos para colocar o
                Vai Rolar? na sua tela inicial:
              </DialogDescription>
            </DialogHeader>

            <ol className="space-y-3 text-sm text-foreground">
              <li className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/15 text-primary font-semibold">
                  1
                </span>
                <span className="flex items-center gap-1.5">
                  Toque em <Share className="h-4 w-4 text-primary" />{" "}
                  <strong>Compartilhar</strong> (barra do Safari).
                </span>
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/15 text-primary font-semibold">
                  2
                </span>
                <span className="flex items-center gap-1.5">
                  Escolha <Plus className="h-4 w-4 text-primary" />{" "}
                  <strong>Adicionar à Tela de Início</strong>.
                </span>
              </li>
            </ol>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  // App já instalado, ou navegador sem suporte → não mostra botão.
  return null;
}
