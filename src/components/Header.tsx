import { Link } from "react-router-dom"
import { Button } from "./ui/button"
import { MessageCircle, User, LogOut, LogIn } from 'lucide-react';
import { useAuth } from "@/contexts/AuthContext";
import ThemeToggle from "./ThemeToggle";
import InstallButton from "./InstallButton";

interface HeaderProps {
  signOut: () => Promise<void>;
}

export default function Header({ signOut }: HeaderProps) {
    const { user } = useAuth()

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
                            <Link
                                to="/contato"
                                className="text-sm font-medium opacity-90 hover:opacity-100 transition"
                            >
                                <Button variant="ghost" size="icon">
                                    <MessageCircle className="h-5 w-5" />
                                </Button>
                            </Link>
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