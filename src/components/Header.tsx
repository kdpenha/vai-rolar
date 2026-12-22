import { Link } from "react-router-dom"
import { Button } from "./ui/button"
import { User, LogOut, LogIn, Users, Shield } from 'lucide-react';
import { useAuth } from "@/contexts/AuthContext";
import { useIncomingRequests } from "@/hooks/use-incoming-requests";
import { useSystemAdmin } from "@/hooks/use-system-admin";
import ThemeToggle from "./ThemeToggle";
import InstallButton from "./InstallButton";
import NotificationBell from "./notifications/NotificationBell";

interface HeaderProps {
  signOut: () => Promise<void>;
}

export default function Header({ signOut }: HeaderProps) {
    const { user } = useAuth()
    // Nº de convites de amizade aguardando resposta -> badge no ícone de Amigos.
    const pedidosAmizade = useIncomingRequests()
    // Admin do sistema -> mostra o atalho para o painel de badges (/admin/badges).
    const { isAdmin } = useSystemAdmin()

    // Header neutro/clean: fundo da app com leve blur e borda inferior,
    // em vez de uma barra colorida inteira. A cor de marca aparece só no "?".
    return(
        <header className="h-16 bg-background/80 backdrop-blur-md border-b border-border text-foreground sticky top-0 z-50 flex items-center px-6">
            <div className="flex w-full items-center justify-between">
                <div>
                    <Link to={'/'} className="flex items-center gap-2">
                    {/* <img
                    src="/logo-img/logotipo.png"
                    alt="Logo de Jogador de Basquete"
                    className="h-10 w-10"
                    /> */}
                    <h1 className="text-2xl font-bold">Vai Rolar<span className="text-primary">?</span></h1>
                    </Link>
                </div>

                <div className="flex items-center gap-1">
                    {/* Botão de instalar o PWA: aparece só quando o navegador permite
                        instalar (Android/Chrome) ou no iOS (com instruções). Some quando
                        o app já está instalado. */}
                    <InstallButton />
                    <ThemeToggle />

                    {user ? (
                        <>
                            {/* Contato saiu do menu/header — agora fica só no footer
                                (link "Fale com o dev" → /contato). */}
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
                            {/* Atalho para o painel de admin do sistema (gerenciar
                                badges). Aparece só para admins do sistema. */}
                            {isAdmin && (
                                <Link to="/admin/badges" aria-label="Painel de badges (admin)">
                                    <Button variant="ghost" size="icon">
                                        <Shield className="h-5 w-5" />
                                    </Button>
                                </Link>
                            )}
                            {/* Perfil agora é uma página própria (/perfil) com estatísticas,
                                em vez de abrir o modal direto. A edição fica num botão lá. */}
                            <Link to="/perfil">
                                <Button variant="ghost" size="icon">
                                    <User className="h-5 w-5" />
                                </Button>
                            </Link>
                            <Button variant="ghost" size="icon" onClick={signOut}>
                                <LogOut className="h-5 w-5" />
                            </Button>
                        </>
                    ) : (
                        <Link to="/auth">
                            <Button variant="default" size="sm" className="gap-1.5">
                                <LogIn className="h-4 w-4" />
                                Entrar
                            </Button>
                        </Link>
                    )}
                </div>
            </div>
        </header>
    )
}