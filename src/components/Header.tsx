import { Link } from "react-router-dom"
import { Button } from "./ui/button"
import { LogIn, Users } from 'lucide-react';
import { useAuth } from "@/contexts/AuthContext";
import { useIncomingRequests } from "@/hooks/use-incoming-requests";
import NotificationBell from "./notifications/NotificationBell";
import SettingsMenu from "./SettingsMenu";
import Logo from "./Logo";

interface HeaderProps {
  signOut: () => Promise<void>;
}

export default function Header({ signOut }: HeaderProps) {
    const { user } = useAuth()
    // Nº de convites de amizade aguardando resposta -> badge no ícone de Amigos.
    const pedidosAmizade = useIncomingRequests()

    // Header enxuto: à mostra ficam só Notificações e Amigos (quando logado).
    // O resto (Perfil, Tema, Instalar app, Admin, Sair) vive no menu de
    // Configurações (engrenagem) — ver src/components/SettingsMenu.tsx.
    // Fundo da app com leve blur e borda inferior; a cor de marca aparece só no "?".
    return(
        <header className="h-16 bg-background/80 backdrop-blur-md border-b border-border text-foreground sticky top-0 z-50 flex items-center px-6">
            <div className="flex w-full items-center justify-between">
                <div>
                    <Link to={'/'} aria-label="Vai Rolar? — início">
                    {/* Logo vetorial da marca (bola + wordmark). Substitui a antiga
                        foto do mascote (logotipo.png). Ver src/components/Logo.tsx. */}
                    <Logo />
                    </Link>
                </div>

                <div className="flex items-center gap-1">
                    {user ? (
                        <>
                            {/* Sino de notificações in-app: lista os avisos (amizade,
                                mural, pelada começando/encerrada) com badge de não
                                lidas. Ver src/components/notifications/NotificationBell. */}
                            <NotificationBell />
                            {/* Amigos: buscar jogadores e gerenciar convites/amizades.
                                O badge aparece quando há convite(s) aguardando resposta. */}
                            <Link
                                to="/amigos"
                                aria-label={
                                    pedidosAmizade > 0
                                        ? `Amigos (${pedidosAmizade} convite(s) pendente(s))`
                                        : 'Amigos'
                                }
                                className="relative"
                            >
                                <Button variant="ghost" size="icon">
                                    <Users className="h-5 w-5" />
                                </Button>
                                {pedidosAmizade > 0 && (
                                    <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-primary-foreground ring-2 ring-background">
                                        {pedidosAmizade > 9 ? '9+' : pedidosAmizade}
                                    </span>
                                )}
                            </Link>
                            {/* Menu de Configurações: Perfil, Tema, Instalar app, Admin
                                (se for admin) e Sair. */}
                            <SettingsMenu signOut={signOut} />
                        </>
                    ) : (
                        <>
                            {/* Deslogado: Configurações (Tema / Instalar app) + Entrar. */}
                            <SettingsMenu signOut={signOut} />
                            <Link to="/auth">
                                <Button variant="default" size="sm" className="gap-1.5">
                                    <LogIn className="h-4 w-4" />
                                    Entrar
                                </Button>
                            </Link>
                        </>
                    )}
                </div>
            </div>
        </header>
    )
}