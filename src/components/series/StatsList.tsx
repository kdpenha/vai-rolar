import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { BarChart3, User, Trophy, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Series } from '@/types/series';
import { PartidaStatComJogador, JogadorPeladaAgg } from '@/types/partidaStats';
import { getSeriesEditions, SeriesEdition } from '@/services/supabase/getSeriesEditions';
import { getPartidaStatsBySeries, agregarPelada } from '@/services/supabase/partidas';
import ShareActivityButton from '@/components/activityart/ShareActivityButton';
import { peladaEncerrada } from '@/components/StatusBadge';

/*
 * Aba "Estatísticas" da página do recorrente (SÓ-LEITURA).
 * - Por edição já realizada, mostra o desempenho de cada jogador pela MÉDIA por
 *   partida (D4) — o total fica como contexto. O lançamento dos números e a
 *   denúncia acontecem na PÁGINA DA EDIÇÃO (/jogo/:id — CourtStats), por partida.
 * - Esta aba só resume e leva até lá (botão "Abrir pelada").
 *
 * Só edições já ocorridas (data_hora <= agora) entram.
 */

interface Props {
  series: Series;
}

// Edição já ocorreu? (base para mostrar estatística)
function jaOcorreu(edition: SeriesEdition): boolean {
  return edition.data_hora <= new Date().toISOString();
}

// Célula compacta de um número de média.
function Num({ label, valor }: { label: string; valor: number }) {
  return (
    <div className="text-center">
      <div className="text-sm font-bold leading-none text-primary">{valor}</div>
      <div className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
    </div>
  );
}

export default function StatsList({ series }: Props) {
  const [editions, setEditions] = useState<SeriesEdition[]>([]);
  // Lançamentos de todas as edições, agrupados por court_id (edição).
  const [statsPorCourt, setStatsPorCourt] = useState<Map<string, PartidaStatComJogador[]>>(new Map());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const carregar = async () => {
      setLoading(true);
      const [edicoes, stats] = await Promise.all([
        getSeriesEditions(series.id),
        getPartidaStatsBySeries(series.id),
      ]);
      const porCourt = new Map<string, PartidaStatComJogador[]>();
      stats.forEach((s) => {
        const lista = porCourt.get(s.court_id) ?? [];
        lista.push(s);
        porCourt.set(s.court_id, lista);
      });
      setEditions(edicoes);
      setStatsPorCourt(porCourt);
      setLoading(false);
    };
    carregar();
  }, [series.id]);

  // Edições já ocorridas, mais recentes primeiro (getSeriesEditions já ordena desc).
  const passadas = useMemo(() => editions.filter(jaOcorreu), [editions]);

  if (loading) {
    return (
      <div className="space-y-2">
        {[1, 2].map((i) => (
          <Skeleton key={i} className="h-24 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (passadas.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="py-8 text-center text-muted-foreground">
            <BarChart3 className="mx-auto mb-2 h-7 w-7 opacity-60" />
            <p className="text-sm">Nenhuma edição realizada ainda para registrar estatísticas.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <ul className="space-y-3">
      {passadas.map((edition) => {
        const agregado: JogadorPeladaAgg[] = agregarPelada(statsPorCourt.get(edition.id) ?? []);
        const mvpUserId = agregado[0]?.userId ?? null;
        const encerradaEd = peladaEncerrada(edition);
        return (
          <li key={edition.id}>
            <Card>
              <CardContent className="space-y-3 py-3">
                <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-sm font-semibold">
                    {format(new Date(edition.data_hora.replace(' ', 'T')), "d 'de' MMM, yyyy", {
                      locale: ptBR,
                    })}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button asChild variant="ghost" size="sm">
                      <Link to={`/jogo/${edition.id}`}>
                        <ExternalLink className="mr-1 h-4 w-4" /> Abrir pelada
                      </Link>
                    </Button>
                    {encerradaEd && <ShareActivityButton courtId={edition.id} variant="ghost" size="sm" />}
                  </div>
                </div>

                {/* Média por partida (read-only). Lançar/denunciar é na página da edição. */}
                {agregado.length === 0 ? (
                  <p className="py-2 text-center text-xs text-muted-foreground">
                    Ninguém lançou estatísticas desta edição ainda.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {agregado.map((a) => {
                      const ehMvp = a.userId === mvpUserId;
                      return (
                        <li
                          key={a.userId}
                          className={`rounded-lg border p-2 ${
                            ehMvp ? 'border-primary/40 bg-primary/5' : 'border-border/40 bg-muted/30'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <Link
                              to={`/jogador/${a.userId}`}
                              className="flex min-w-0 flex-1 items-center gap-3 transition-opacity hover:opacity-80"
                            >
                              <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-primary/10">
                                {a.foto ? (
                                  <img src={a.foto} alt="Foto de perfil" className="h-full w-full object-cover" />
                                ) : (
                                  <User className="h-8 w-8 p-2 text-primary" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <span className="flex items-center gap-1 truncate text-sm">
                                  {ehMvp && <Trophy className="h-3.5 w-3.5 shrink-0 text-primary" />}
                                  {a.nome || 'Usuário'}
                                </span>
                                <span className="text-[10px] text-muted-foreground">
                                  {a.partidasJogadas} partida{a.partidasJogadas !== 1 ? 's' : ''} • total{' '}
                                  {a.total.pontos} pts
                                </span>
                              </div>
                            </Link>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <Num label="PTS" valor={a.media.pontos} />
                              <Num label="AST" valor={a.media.assistencias} />
                              <Num label="REB" valor={a.media.rebotes} />
                              <Num label="3PT" valor={a.media.bolasTres} />
                              <Num label="ROU" valor={a.media.roubos} />
                              <Num label="TOC" valor={a.media.tocos} />
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
