import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import Home from "./pages/Home";
import Auth from "./pages/Auth";
import NotFound from "./pages/NotFound";
import ContactPage from "./pages/ContactPage";
import NewPassword from "./pages/NewPassword";
import ForgotPassword from "./pages/ForgotPassword";
import SeriesDetail from "./pages/SeriesDetail";
import CourtDetail from "./pages/CourtDetail";
import ActivityArt from "./pages/ActivityArt";
import Profile from "./pages/Profile";
import Amigos from "./pages/Amigos";
import AdminBadges from "./pages/AdminBadges";
import AccountSettings from "./pages/AccountSettings";
import BaixarApp from "./pages/BaixarApp";
import FooterSection from "./components/Footer";

const queryClient = new QueryClient();

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }
  
  if (user) {
    return <Navigate to="/" replace />;
  }
  
  return <>{children}</>;
}

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<Home />} />
    <Route path="/auth" element={<PublicRoute><Auth /></PublicRoute>} />
    <Route path="/reset-password" element={<NewPassword />} />
    <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
    <Route path="/contato" element={<ContactPage />} />
    {/* Página pública de download do app Android (APK) + instruções de instalação */}
    <Route path="/app" element={<BaixarApp />} />
    {/* Página pública de detalhes de uma pelada recorrente (por series_id) */}
    <Route path="/recorrente/:seriesId" element={<SeriesDetail />} />
    {/* Página pública de um jogo (deep link de compartilhamento, por court id) */}
    <Route path="/jogo/:courtId" element={<CourtDetail />} />
    {/* Estúdio de arte para compartilhar a pelada (ver helpful/compartilhar-atividade-proposta.md) */}
    <Route path="/jogo/:courtId/arte" element={<ActivityArt />} />
    {/* Perfil do próprio usuário (exige login; o componente redireciona) */}
    <Route path="/perfil" element={<Profile />} />
    {/* Perfil público de um jogador qualquer (por user_id) */}
    <Route path="/jogador/:userId" element={<Profile />} />
    {/* Amigos: buscar usuários, enviar/aceitar convites (exige login) */}
    <Route path="/amigos" element={<Amigos />} />
    {/* Configurações da conta: alterar e-mail e senha (exige login; o
        componente redireciona para /auth se não houver sessão) */}
    <Route path="/conta" element={<AccountSettings />} />
    {/* Painel de admin do sistema: gerenciar badges (o componente protege e
        redireciona quem não for admin do sistema) */}
    <Route path="/admin/badges" element={<AdminBadges />} />
    <Route path="*" element={<NotFound />} />
  </Routes>
);

// ThemeProvider (next-themes): controla a classe `dark` no <html>.
// defaultTheme="dark" mantém o app abrindo no tema escuro; enableSystem desligado
// para que o toggle seja uma alternância explícita claro/escuro.
const App = () => (
  <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <AppRoutes />
            <FooterSection/>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
