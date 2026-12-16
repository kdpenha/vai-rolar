import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ArrowLeft, Calendar, Clock, Users, Repeat } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import Header from '@/components/Header';
import ProfileDialog from '@/components/ProfileDialog';
import StatusBadge from '@/components/StatusBadge';
import SeriesDetailHeader from '@/components/series/SeriesDetailHeader';
import FeedbackList from '@/components/series/FeedbackList';
import StatsList from '@/components/series/StatsList';
import WeeklyMvp from '@/components/series/WeeklyMvp';
import SeasonStats from '@/components/series/SeasonStats';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Series } from '@/types/series';
import { Court } from '@/types/court';
import { getSeriesById } from '@/services/supabase/getSeriesById';
import { getSeriesEditions, SeriesEdition } from '@/services/supabase/getSeriesEditions';

/*
 * Página pública de detalhes de uma pelada recorrente: /recorrente/:seriesId.
 *
 * Estrutura (conforme o plano em helpful/plano-basquetes-recorrentes.md):
 *   - Cabeçalho com os dados do molde (SeriesDetailHeader).
 *   - Abas (shadcn Tabs) que deixam as features futuras "plugáveis":
 *       • Visão geral: próxima edição + nº de confirmados.
 *       • Feedbacks (Etapa 2): lista + formulário.
 *       • MVPs (Etapa 3): jogador destaque por edição.
 *       • Histórico (MVP leve): lista das edições (ocorrências em `courts`).
 *
 * É pública (coerente com a Home); para funcionar a quem não é o dono da série,
 * depende da policy de SELECT pública em court_series (migration
 * 20261216_court_series_select_publico.sql).
 */

// Converte o `data_hora` do Supabase (string) em Date de forma segura
// (mesmo tratamento do CourtCard: troca o espaço por 'T').
function toDate(value: string): Date {
  return new Date(value.replace(' ', 'T'));
}

export default function SeriesDetail() {
  const { seriesId } = useParams<{ seriesId: string }>();
  const navigate = useNavigate();
  const { signOut } = useAuth();

  // Estado do ProfileDialog (o Header exige essas props, igual à Home)
  const [profileOpen, setProfileOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [series, setSeries] = useState<Series | null>(null);
  const [proxima, setProxima] = useState<Court | null>(null);
  const [confirmadosProxima, setConfirmadosProxima] = useState(0);
  const [editions, setEditions] = useState<SeriesEdition[]>([]);

  // Busca os dados da série + próxima ocorrência + histórico de edições.
  // Segue o padrão de fetch manual (useState/useEffect) usado no resto do app.
  useEffect(() => {
    if (!seriesId) return;
    let ativo = true;

    (async () => {
      setLoading(true);
      const [{ series, proxima, confirmadosProxima }, edicoes] = await Promise.all([
        getSeriesById(seriesId),
        getSeriesEditions(seriesId),
      ]);
      if (!ativo) return;
      setSeries(series);
      setProxima(proxima);
      setConfirmadosProxima(confirmadosProxima);
      setEditions(edicoes);
      setLoading(false);
    })();

    // Evita setar estado se o componente desmontar antes do fetch terminar
    return () => {
      ativo = false;
    };
  }, [seriesId]);

  return (
    <div className="min-h-screen bg-background">
      <Header profileOpen={profileOpen} setProfileOpen={setProfileOpen} signOut={signOut} />

      <main className="mx-auto max-w-3xl p-4 pb-24 md:pb-8">
        {/* Voltar — volta para a tela anterior (feed, Minhas Recorrentes, etc.) */}
        <Button variant="ghost" size="sm" className="mb-3 -ml-2" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-1 h-4 w-4" /> Voltar
        </Button>

        {/* Carregando: esqueleto do cabeçalho + abas */}
        {loading && (
          <div className="space-y-4">
            <Skeleton className="h-52 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-md" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        )}

        {/* Série inexistente (id inválido ou sem permissão de leitura) */}
        {!loading && !series && (
          <div className="py-16 text-center text-muted-foreground">
            <Repeat className="mx-auto mb-3 h-8 w-8 opacity-60" />
            <p className="font-medium">Pelada recorrente não encontrada.</p>
            <p className="text-sm">O link pode estar errado ou a série foi removida.</p>
            <Button className="mt-4" onClick={() => navigate('/')}>
              Voltar para a Home
            </Button>
          </div>
        )}

        {/* Conteúdo */}
        {!loading && series && (
          <div className="space-y-4">
            <SeriesDetailHeader series={series} />

            <Tabs defaultValue="visao-geral">
              <TabsList className="w-full justify-start overflow-x-auto">
                <TabsTrigger value="visao-geral">Visão geral</TabsTrigger>
                <TabsTrigger value="mvp">MVP da semana</TabsTrigger>
                <TabsTrigger value="estatisticas">Estatísticas</TabsTrigger>
                <TabsTrigger value="feedbacks">Feedbacks</TabsTrigger>
                <TabsTrigger value="historico">Histórico</TabsTrigger>
              </TabsList>

              {/* ---- Visão geral: próxima edição + resumo agregado da pelada ---- */}
              <TabsContent value="visao-geral" className="space-y-4">
                <Card>
                  <CardContent className="space-y-3 pt-6">
                    {proxima ? (
                      <>
                        <p className="text-sm font-semibold text-muted-foreground">Próxima edição</p>
                        <div className="flex items-center gap-2 text-sm">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          <span>
                            {format(toDate(proxima.data_hora), "EEEE, d 'de' MMMM", { locale: ptBR })}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          <span>{format(toDate(proxima.data_hora), 'HH:mm')}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <Users className="h-4 w-4 text-muted-foreground" />
                          <span>
                            {confirmadosProxima} confirmado{confirmadosProxima !== 1 ? 's' : ''}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="py-6 text-center text-sm text-muted-foreground">
                        {series.ativo
                          ? 'Nenhuma edição agendada no momento.'
                          : 'Série pausada — não há novas edições sendo geradas.'}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Resumo agregado da pelada (edições, média de confirmados, rankings) */}
                <SeasonStats seriesId={series.id} />
              </TabsContent>

              {/* ---- MVP da semana: destaque automático pelas estatísticas ---- */}
              <TabsContent value="mvp">
                <WeeklyMvp seriesId={series.id} />
              </TabsContent>

              {/* ---- Feedbacks (Etapa 2): lista + formulário ---- */}
              <TabsContent value="feedbacks">
                <FeedbackList seriesId={series.id} />
              </TabsContent>

              {/* ---- Estatísticas: cada participante informa seus números por edição ---- */}
              <TabsContent value="estatisticas">
                <StatsList series={series} />
              </TabsContent>

              {/* ---- Histórico (MVP leve): lista de edições ---- */}
              <TabsContent value="historico">
                {editions.length === 0 ? (
                  <Card>
                    <CardContent className="pt-6">
                      <div className="py-8 text-center text-sm text-muted-foreground">
                        Ainda não há edições geradas para esta série.
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-2">
                    {editions.map((edition) => (
                      <Card key={edition.id}>
                        <CardContent className="flex items-center justify-between gap-3 py-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-sm font-medium">
                              <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
                              <span className="truncate">
                                {format(toDate(edition.data_hora), "d 'de' MMM, yyyy", { locale: ptBR })}
                                {' · '}
                                {format(toDate(edition.data_hora), 'HH:mm')}
                              </span>
                            </div>
                            <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                              <Users className="h-3.5 w-3.5" />
                              <span>
                                {edition.confirmados} confirmado{edition.confirmados !== 1 ? 's' : ''}
                              </span>
                            </div>
                          </div>
                          {/* StatusBadge aceita um Court; SeriesEdition estende Court */}
                          <StatusBadge court={edition} className="shrink-0" />
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </div>
        )}
      </main>

      <ProfileDialog open={profileOpen} onOpenChange={setProfileOpen} />
    </div>
  );
}
