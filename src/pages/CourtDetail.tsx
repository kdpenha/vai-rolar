import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, MapPinned } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import Header from '@/components/Header';
import CourtCard from '@/components/CourtCard';
import CourtChat from '@/components/court/CourtChat';
import CourtStats from '@/components/court/CourtStats';
import { getEffectiveStatus, peladaEncerrada } from '@/components/StatusBadge';
import ShareButton from '@/components/ShareButton';
import ShareActivityButton from '@/components/activityart/ShareActivityButton';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Court } from '@/types/court';
import { Attendance } from '@/types/attendance';
import { getCourtById } from '@/services/supabase/getCourtById';
import { getMyAdminSeriesIds } from '@/services/supabase/seriesAdmins';
import { useRealtimeCourts } from '@/hooks/use-realtime-courts';
import { courtShareUrl, courtShareText } from '@/lib/share';

/*
 * Página pública de um jogo (deep link de compartilhamento): /jogo/:courtId.
 *
 * É o destino do link compartilhado por WhatsApp/etc. Pública, coerente com a
 * Home (qualquer visitante vê; marcar presença exige login, tratado dentro do
 * CourtCard via useRequireAuth). Reaproveita o CourtCard para manter o mesmo
 * visual e as mesmas ações (entrar/sair, confirmados, editar/finalizar/excluir
 * para o dono) do feed.
 *
 * Open Graph: o preview rico no WhatsApp (que não roda JS) é gerado no servidor
 * por uma Cloudflare Pages Function (functions/jogo/[id].js). Aqui fazemos só o
 * "espelho" client-side das meta tags (título da aba + og), que ajuda crawlers
 * que executam JS e deixa o título da aba correto durante a navegação SPA.
 */

// Atualiza (e depois restaura) as meta tags de Open Graph + título da aba para
// refletir o jogo aberto. Progressive enhancement: a fonte da verdade para o
// crawler do WhatsApp é a Pages Function; isto cobre o título da aba e crawlers
// que rodam JS. Retorna uma função de limpeza que restaura os valores originais.
function aplicarMetaDoJogo(court: Court): () => void {
  const setMeta = (selector: string, content: string): (() => void) => {
    const el = document.head.querySelector<HTMLMetaElement>(selector);
    if (!el) return () => {};
    const anterior = el.getAttribute('content') ?? '';
    el.setAttribute('content', content);
    return () => el.setAttribute('content', anterior);
  };

  const tituloAnterior = document.title;
  const titulo = `${court.nome_local} — Vai Rolar?`;
  const descricao = `Pelada de basquete em ${court.nome_local} (nível ${court.nivel}). Confirma presença no Vai Rolar?`;
  const imagem = court.photo_url || `${window.location.origin}/logo-img/bola-de-basquete.png`;

  document.title = titulo;
  const restauradores = [
    setMeta('meta[name="description"]', descricao),
    setMeta('meta[property="og:title"]', titulo),
    setMeta('meta[property="og:description"]', descricao),
    setMeta('meta[property="og:image"]', imagem),
  ];

  return () => {
    document.title = tituloAnterior;
    restauradores.forEach((r) => r());
  };
}

export default function CourtDetail() {
  const { courtId } = useParams<{ courtId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, signOut } = useAuth();

  const [loading, setLoading] = useState(true);
  const [court, setCourt] = useState<Court | null>(null);
  const [attendances, setAttendances] = useState<Attendance[]>([]);

  // Busca o jogo + confirmados. Exposto como callback para o CourtCard poder
  // recarregar após entrar/sair do jogo (prop onUpdate), sem o reload geral.
  const carregar = useCallback(async () => {
    if (!courtId) return;
    const { court, attendances } = await getCourtById(courtId);
    setCourt(court);
    setAttendances(attendances);
    setLoading(false);
  }, [courtId]);

  useEffect(() => {
    let ativo = true;
    setLoading(true);
    (async () => {
      if (!courtId) return;
      const { court, attendances } = await getCourtById(courtId);
      if (!ativo) return;
      setCourt(court);
      setAttendances(attendances);
      setLoading(false);
    })();
    return () => {
      ativo = false;
    };
  }, [courtId]);

  // Espelha as meta tags/título enquanto este jogo está aberto.
  useEffect(() => {
    if (!court) return;
    return aplicarMetaDoJogo(court);
  }, [court]);

  // Deep link para as estatísticas (#estatisticas): quando o card de uma pelada
  // ROLANDO leva para cá, rola até a seção de estatísticas assim que ela existe.
  useEffect(() => {
    if (loading || !court) return;
    if (location.hash !== '#estatisticas') return;
    // espera o próximo frame para o CourtStats já estar montado
    const t = setTimeout(() => {
      document.getElementById('estatisticas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
    return () => clearTimeout(t);
  }, [loading, court, location.hash]);

  // Realtime: atualiza confirmados e status deste jogo sem reload (escopado ao id).
  // `carregar` já é silencioso (não liga o skeleton), então a atualização é suave.
  useRealtimeCourts(carregar, { courtId });

  // isAttending / isOwner são relativos ao usuário logado (como no feed).
  const isAttending = !!user && attendances.some((a) => a.user_id === user.id);
  const isOwner = !!user && court?.criado_por === user.id;

  // Séries em que o usuário é co-admin (gerente): libera editar/terminar este
  // jogo pelo CourtCard quando ele é ocorrência de uma série que o usuário
  // administra sem ser o dono — mesma regra do feed (ver funcionalidades.md).
  const [adminSeriesIds, setAdminSeriesIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!user?.id) {
      setAdminSeriesIds(new Set());
      return;
    }
    getMyAdminSeriesIds(user.id).then((ids) => setAdminSeriesIds(new Set(ids)));
  }, [user?.id]);
  const isSeriesManager =
    !isOwner && !!court?.series_id && adminSeriesIds.has(court.series_id);

  return (
    <div className="min-h-screen bg-background">
      <Header signOut={signOut} />

      <main className="mx-auto max-w-2xl p-4 pb-24 md:pb-8">
        {/* Voltar — volta para a tela anterior (feed, link direto -> Home) */}
        <Button variant="ghost" size="sm" className="mb-3 -ml-2" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-1 h-4 w-4" /> Voltar
        </Button>

        {/* Carregando: esqueleto do card */}
        {loading && (
          <div className="space-y-4">
            <Skeleton className="h-40 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        )}

        {/* Jogo inexistente (id inválido, excluído ou já finalizado/removido) */}
        {!loading && !court && (
          <div className="py-16 text-center text-muted-foreground">
            <MapPinned className="mx-auto mb-3 h-8 w-8 opacity-60" />
            <p className="font-medium">Jogo não encontrado.</p>
            <p className="text-sm">O link pode estar errado ou o jogo já foi encerrado.</p>
            <Button className="mt-4" onClick={() => navigate('/')}>
              Ver jogos na Home
            </Button>
          </div>
        )}

        {/* Conteúdo: o próprio CourtCard (mesmas ações do feed) + atalho de compartilhar */}
        {!loading && court && (
          <div className="space-y-4">
            <CourtCard
              court={court}
              attendances={attendances}
              isAttending={isAttending}
              isOwner={isOwner}
              isSeriesManager={isSeriesManager}
              onUpdate={carregar}
            />

            {/* CTA extra de compartilhar, bem visível na página do jogo. O resumo
                para o story (ShareActivityButton) só aparece depois que a pelada
                encerra (terminada ou 5h após o início) — ver peladaEncerrada. */}
            <div className="flex flex-wrap justify-center gap-2">
              <ShareButton
                url={courtShareUrl(court.id)}
                title={court.nome_local}
                text={courtShareText(court.nome_local)}
                variant="outline"
                size="default"
              />
              {peladaEncerrada(court) && <ShareActivityButton courtId={court.id} />}
            </div>

            {/* Estatísticas do jogo: cada participante informa os próprios
                números. Só aparece quando a pelada já está rolando ou encerrada
                (não faz sentido lançar números de um jogo futuro). Serve tanto
                para pelada avulsa quanto para edição de série recorrente. */}
            {getEffectiveStatus(court) !== 'scheduled' && (
              <CourtStats court={court} attendances={attendances} canManage={isOwner || isSeriesManager} />
            )}

            {/* Chat do jogo: comentários para combinar detalhes (sem e-mail). */}
            <CourtChat courtId={court.id} courtOwnerId={court.criado_por} />
          </div>
        )}
      </main>
    </div>
  );
}
