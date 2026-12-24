import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Settings,
  User,
  UserCog,
  Shield,
  Sun,
  Moon,
  Download,
  Smartphone,
  LogOut,
  Share,
  Plus,
} from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "./ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "./ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { useSystemAdmin } from "@/hooks/use-system-admin";
import { usePwaInstall } from "@/hooks/usePwaInstall";

/**
 * SettingsMenu — menu de "Configurações" (engrenagem) no Header.
 *
 * Concentra as ações secundárias que antes ficavam soltas no cabeçalho, para
 * reduzir a quantidade de informação visível. Fora dele, o Header mostra apenas
 * Notificações e Amigos (quando logado).
 *
 * Itens:
 * - Perfil e Admin (badges) → só quando logado (Admin só para admin do sistema).
 * - Tema claro/escuro → alterna o tema sem fechar o menu.
 * - Instalar app → dispara o diálogo nativo (Android/Chrome) ou abre as
 *   instruções do iOS; só aparece quando a instalação é possível.
 * - Sair → logout (só quando logado).
 *
 * Reúne a lógica que antes vivia em ThemeToggle e InstallButton.
 */
export default function SettingsMenu({
  signOut,
}: {
  signOut: () => Promise<void>;
}) {
  const { user } = useAuth();
  const { isAdmin } = useSystemAdmin();
  const { resolvedTheme, setTheme } = useTheme();
  const { canInstall, isIOS, promptInstall } = usePwaInstall();

  // Evita flash/mismatch: o tema real só é conhecido após montar no cliente.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isDark = mounted ? resolvedTheme === "dark" : true;

  // Modal de instruções de instalação no iOS (Safari não tem diálogo nativo).
  const [showIOSHelp, setShowIOSHelp] = useState(false);
  const podeInstalar = canInstall || isIOS;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Configurações">
            <Settings className="h-5 w-5" />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>Configurações</DropdownMenuLabel>
          <DropdownMenuSeparator />

          {user && (
            <>
              <DropdownMenuItem asChild>
                <Link to="/perfil" className="cursor-pointer">
                  <User className="mr-2 h-4 w-4" />
                  Perfil
                </Link>
              </DropdownMenuItem>

              <DropdownMenuItem asChild>
                <Link to="/conta" className="cursor-pointer">
                  <UserCog className="mr-2 h-4 w-4" />
                  Configurações da conta
                </Link>
              </DropdownMenuItem>

              {isAdmin && (
                <DropdownMenuItem asChild>
                  <Link to="/admin/badges" className="cursor-pointer">
                    <Shield className="mr-2 h-4 w-4" />
                    Badges (admin)
                  </Link>
                </DropdownMenuItem>
              )}

              <DropdownMenuSeparator />
            </>
          )}

          {/* Alterna o tema; preventDefault mantém o menu aberto na troca. */}
          <DropdownMenuItem
            className="cursor-pointer"
            onSelect={(e) => {
              e.preventDefault();
              setTheme(isDark ? "light" : "dark");
            }}
          >
            {isDark ? (
              <Sun className="mr-2 h-4 w-4" />
            ) : (
              <Moon className="mr-2 h-4 w-4" />
            )}
            {isDark ? "Tema claro" : "Tema escuro"}
          </DropdownMenuItem>

          {podeInstalar && (
            <DropdownMenuItem
              className="cursor-pointer"
              onSelect={() => {
                if (canInstall) promptInstall();
                else setShowIOSHelp(true);
              }}
            >
              <Download className="mr-2 h-4 w-4" />
              Instalar site
            </DropdownMenuItem>
          )}

          {/* Baixar o app Android (APK) — página com download + instruções. */}
          <DropdownMenuItem asChild>
            <Link to="/app" className="cursor-pointer">
              <Smartphone className="mr-2 h-4 w-4" />
              Baixar app (Android)
            </Link>
          </DropdownMenuItem>

          {user && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="cursor-pointer"
                onSelect={() => signOut()}
              >
                <LogOut className="mr-2 h-4 w-4" />
                Sair
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Instruções de instalação no iPhone/iPad (fora do menu para não sumir
          quando o dropdown fecha). */}
      <Dialog open={showIOSHelp} onOpenChange={setShowIOSHelp}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Instalar no iPhone</DialogTitle>
            <DialogDescription>
              O Safari não instala sozinho. Siga dois passos para colocar o Vai
              Rolar? na sua tela inicial:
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
