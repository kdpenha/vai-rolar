import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Sparkles, MapPinned } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import Header from '@/components/Header';
import ActivityShareStudio from '@/components/activityart/ActivityShareStudio';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ActivitySummary } from '@/types/activitySummary';
import { getActivitySummary } from '@/services/supabase/activitySummary';

/*
 * Página do estúdio de arte de compartilhamento: /jogo/:courtId/arte.
 *
 * Carrega o resumo da pelada (getActivitySummary) e monta o estúdio
 * (ActivityShareStudio). Pública como a página do jogo: o resumo é lido do que
 * já é público (jogo, presenças, estatísticas). Se houver usuário logado, o
 * resumo inclui "meus números" e o selo de MVP (quando for ele o MVP).
 */
export default function ActivityArt() {
  const { courtId } = useParams<{ courtId: string }>();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<ActivitySummary | null>(null);

  useEffect(() => {
    let ativo = true;
    setLoading(true);
    (async () => {
      if (!courtId) return;
      const resumo = await getActivitySummary(courtId, user?.id);
      if (!ativo) return;
      setSummary(resumo);
      setLoading(false);
    })();
    return () => {
      ativo = false;
    };
  }, [courtId, user?.id]);

  return (
    <div className="min-h-screen bg-background">
      <Header signOut={signOut} />

      <main className="mx-auto max-w-2xl p-4 pb-24 md:pb-8">
        <Button variant="ghost" size="sm" className="mb-3 -ml-2" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-1 h-4 w-4" /> Voltar
        </Button>

        <h1 className="mb-1 flex items-center gap-2 text-xl font-semibold">
          <Sparkles className="h-5 w-5 text-primary" /> Compartilhar atividade
        </h1>
        <p className="mb-5 text-sm text-muted-foreground">
          Monte uma arte da pelada para postar no seu story.
        </p>

        {loading && (
          <div className="flex justify-center">
            <Skeleton className="h-[500px] w-full max-w-[300px] rounded-2xl" />
          </div>
        )}

        {!loading && !summary && (
          <div className="py-16 text-center text-muted-foreground">
            <MapPinned className="mx-auto mb-3 h-8 w-8 opacity-60" />
            <p className="font-medium">Pelada não encontrada.</p>
            <p className="text-sm">O link pode estar errado ou o jogo já foi removido.</p>
            <Button className="mt-4" onClick={() => navigate('/')}>
              Ver jogos na Home
            </Button>
          </div>
        )}

        {!loading && summary && <ActivityShareStudio summary={summary} />}
      </main>
    </div>
  );
}
