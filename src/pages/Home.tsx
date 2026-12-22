import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import CourtsList from '@/components/CourtsList';
import CreateCourtDialog from '@/components/CreateCourtDialog';
import LiveList from '@/components/LiveList';
import HistoryList from '@/components/HistoryList';
import SeriesList from '@/components/SeriesList';
import Header from '@/components/Header';
import Changelog from '@/components/Changelog';
import SideNav, { HomeView } from '@/components/SideNav';
import BottomNav from '@/components/BottomNav';
import LivePeladaStatsBanner from '@/components/stats/LivePeladaStatsBanner';
import ResumoPeladaPrompt from '@/components/stats/ResumoPeladaPrompt';
import { CHANGELOG_VERSION, CHANGELOG_SEEN_KEY } from '@/lib/changelog';

export default function Home() {
  const {
    signOut
  } = useAuth();
  const navigate = useNavigate();
  const { isAuthenticated, requireAuth } = useRequireAuth();
  const [createOpen, setCreateOpen] = useState(false);
  const [ showChangelog, setShowChangelog ] = useState(false)
  // Feed atualmente exibido (substitui as antigas abas pelo menu lateral)
  const [ view, setView ] = useState<HomeView>('upcoming');

  useEffect(() => {
    const seen = localStorage.getItem(CHANGELOG_SEEN_KEY);

    if (seen !== CHANGELOG_VERSION) {
      setShowChangelog(true);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated && (view === 'series' || view === 'history')) {
      setView('upcoming');
    }
  }, [isAuthenticated, view]);

  const closeModal = () => {
    localStorage.setItem(CHANGELOG_SEEN_KEY, CHANGELOG_VERSION);
    setShowChangelog(false);
  };

  return <div className="min-h-screen bg-background">
      <Header signOut={signOut} />

      {/* Main Content — menu lateral (desktop) + feed selecionado.
          pb-24 no mobile evita que o conteúdo fique atrás do BottomNav fixo. */}
      <main className="max-w-5xl mx-auto p-4 pb-24 md:pb-4">
        {/* Aviso: pelada que você confirmou está rolando -> informar estatística */}
        <LivePeladaStatsBanner />

        <div className="flex flex-col gap-4 md:flex-row md:gap-6">
          {/* Menu lateral: só no desktop; no mobile a navegação é o BottomNav */}
          <aside className="hidden md:block md:w-56 md:shrink-0">
            <div className="md:sticky md:top-20">
              <SideNav active={view} onChange={setView} showPersonal={isAuthenticated} />
            </div>
          </aside>

          {/* Feed ativo */}
          <div className="min-w-0 flex-1">
            {view === 'upcoming' && <CourtsList />}
            {view === 'live' && <LiveList />}
            {view === 'series' && isAuthenticated && <SeriesList />}
            {view === 'history' && isAuthenticated && <HistoryList />}
          </div>
        </div>

        {/* FAB — sobe acima do BottomNav no mobile (bottom-20), padrão no desktop */}
        <Button onClick={() => requireAuth(() => setCreateOpen(true))} className="fixed bottom-20 right-6 md:bottom-6 h-14 w-14 rounded-full shadow-lg" size="icon">
          <Plus className="h-6 w-6" />
        </Button>
      </main>

      {/* Navegação inferior (mobile). Perfil agora leva à página /perfil
          (exige login, igual às demais ações pessoais). */}
      <BottomNav
        active={view}
        onChange={setView}
        onProfile={() => requireAuth(() => navigate('/perfil'))}
        showPersonal={isAuthenticated}
      />

      <CreateCourtDialog open={createOpen} onOpenChange={setCreateOpen} />

      {showChangelog && (
        <Changelog closeModal={closeModal}/>
      )}

      {/* Aviso "sua pelada acabou — gerar resumo?" (modal estilo changelog).
          Segurado enquanto o changelog está aberto para os dois modais não
          brigarem pela tela; o aviso de resumo aparece assim que o changelog
          fechar (ou já de cara, quando não há novidades a mostrar). */}
      <ResumoPeladaPrompt enabled={!showChangelog} />

    </div>;
}