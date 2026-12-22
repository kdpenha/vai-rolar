import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { BarChart3, User, Plus, Pencil, Flag, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/hooks/use-toast';
import { Series } from '@/types/series';
import { PlayerStatComJogador } from '@/types/playerStats';
import { getSeriesEditions, SeriesEdition } from '@/services/supabase/getSeriesEditions';
import { getStatsBySeries, getMyParticipation } from '@/services/supabase/playerStats';
import {
  getReportsInfo,
  reportStat,
  unreportStat,
  reportKey,
  StatReportInfo,
} from '@/services/supabase/statReports';
import StatsForm from './StatsForm';
import ShareActivityButton from '@/components/activityart/ShareActivityButton';
import { peladaEncerrada } from '@/components/StatusBadge';

/*
 * Aba "Estatísticas" da página do recorrente.
 * - Cada participante informa as PRÓPRIAS estatísticas (pontos, assistências,
 *   bolas de 3, rebotes) das edições em que jogou.
 * - A página mostra, por edição já realizada, o desempenho informado de cada um,
 *   ordenado por pontos (base para o ranking/MVP automático).
 * - CONTROLE ANTI-MENTIRA: quem participou da edição pode DENUNCIAR os números de
 *   outro jogador. Ao atingir o limite (3 denúncias OU metade dos presentes), a
 *   estatística é ANULADA: some dos rankings e o jogador não pode mais informá-la.
 *
 * Só edições já ocorridas (data_hora <= agora) entram.
 */

interface Props {
  series: Series;
}

// Edição já ocorreu? (base para informar estatística)
function jaOcorreu(edition: SeriesEdition): boolean {
  return edition.data_hora <= new Date().toISOString();
}

// Célula compacta de um número (mostra "–" quando não informado).
// `anulada` risca o valor para deixar claro que não vale mais.
function Num({ label, valor, anulada }: { label: string; valor: number | null; anulada?: boolean }) {
  return (
    <div className="text-center">
      <div
        className={`text-sm font-bold leading-none text-primary ${anulada ? 'line-through opacity-50' : ''}`}
      >
        {valor != null ? valor : '–'}
      </div>
      <div className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
    </div>
  );
}

export default function StatsList({ series }: Props) {
  const { user } = useAuth();

  const [editions, setEditions] = useState<SeriesEdition[]>([]);
  const [statsPorCourt, setStatsPorCourt] = useState<Map<string, PlayerStatComJogador[]>>(new Map());
  const [minhasParticipacoes, setMinhasParticipacoes] = useState<Set<string>>(new Set());
  // Denúncias por (edição, jogador): `${court_id}:${user_id}` -> info.
  const [reportsInfo, setReportsInfo] = useState<Map<string, StatReportInfo>>(new Map());
  const [loading, setLoading] = useState(true);
  // Edição cujo formulário "meus números" está aberto
  const [formCourt, setFormCourt] = useState<SeriesEdition | null>(null);
  // Chave da denúncia em andamento (desabilita o botão enquanto grava)
  const [denunciando, setDenunciando] = useState<string | null>(null);

  const carregar = async () => {
    setLoading(true);
    const [edicoes, stats] = await Promise.all([
      getSeriesEditions(series.id),
      getStatsBySeries(series.id),
    ]);

    // Participação do usuário logado + denúncias só entre as edições já ocorridas
    const idsPassadas = edicoes.filter(jaOcorreu).map((e) => e.id);
    const [participacoes, reports] = await Promise.all([
      user ? getMyParticipation(idsPassadas, user.id) : Promise.resolve(new Set<string>()),
      getReportsInfo(idsPassadas, user?.id),
    ]);

    setEditions(edicoes);
    setStatsPorCourt(stats);
    setMinhasParticipacoes(participacoes);
    setReportsInfo(reports);
    setLoading(false);
  };

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series.id, user?.id]);

  // Edições já ocorridas, mais recentes primeiro (getSeriesEditions já ordena desc).
  const passadas = useMemo(() => editions.filter(jaOcorreu), [editions]);

  // Minha estatística numa edição (p/ pré-preencher o form e trocar o rótulo do botão).
  const minhaStat = (courtId: string): PlayerStatComJogador | null =>
    statsPorCourt.get(courtId)?.find((s) => s.user_id === user?.id) ?? null;

  // Denuncia (ou retira a denúncia) da estatística de outro jogador numa edição.
  const alternarDenuncia = async (courtId: string, targetUserId: string) => {
    if (!user) return;
    const k = reportKey(courtId, targetUserId);
    const jaDenunciei = reportsInfo.get(k)?.denuncieiEu ?? false;
    setDenunciando(k);
    const acao = jaDenunciei ? unreportStat : reportStat;
    const { error } = await acao({ courtId, targetUserId, reporterId: user.id });
    setDenunciando(null);
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: jaDenunciei ? 'Denúncia retirada' : 'Denúncia registrada' });
    carregar();
  };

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
    <>
      <ul className="space-y-3">
        {passadas.map((edition) => {
          const lista = statsPorCourt.get(edition.id) ?? [];
          const participei = minhasParticipacoes.has(edition.id);
          const minhaAtual = minhaStat(edition.id);
          const jaInformei = !!minhaAtual;
          const minhaAnulada = !!minhaAtual?.anulada;
          // Encerrada (terminada ou 5h após o início): trava a edição dos números
          // e libera o resumo desta edição.
          const encerradaEd = peladaEncerrada(edition);
          return (
            <li key={edition.id}>
              <Card>
                <CardContent className="space-y-3 py-3">
                  {/* Cabeçalho da edição: data + ações (gerar resumo / meus números).
                      No mobile empilha (data em cima, botões abaixo com quebra) para
                      os botões longos não estourarem a linha; em telas >= sm fica lado a lado. */}
                  <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-sm font-semibold">
                      {format(new Date(edition.data_hora.replace(' ', 'T')), "d 'de' MMM, yyyy", {
                        locale: ptBR,
                      })}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {encerradaEd ? (
                        /* Encerrada: libera o resumo desta edição (cada edição é um
                           court_id). Aberto a qualquer um; o resumo leva "meus
                           números"/MVP de quem está logado. */
                        <ShareActivityButton courtId={edition.id} variant="ghost" size="sm" />
                      ) : (
                        /* Ainda rolando: só quem participou (e está logado) lança/edita
                           os próprios números. Anulada por denúncias não pode mais. */
                        participei &&
                        (minhaAnulada ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1 text-[11px] font-semibold text-destructive">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            Sua estatística foi anulada
                          </span>
                        ) : (
                          <Button variant="outline" size="sm" onClick={() => setFormCourt(edition)}>
                            {jaInformei ? (
                              <>
                                <Pencil className="mr-1 h-4 w-4" /> Editar meus números
                              </>
                            ) : (
                              <>
                                <Plus className="mr-1 h-4 w-4" /> Informar meus números
                              </>
                            )}
                          </Button>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Desempenho informado (ordenado por pontos desc; anuladas por último) */}
                  {lista.length === 0 ? (
                    <p className="py-2 text-center text-xs text-muted-foreground">
                      Ninguém informou estatísticas desta edição ainda.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {lista.map((s) => {
                        const k = reportKey(edition.id, s.user_id);
                        const info = reportsInfo.get(k);
                        const denuncias = info?.denuncias ?? 0;
                        const limite = info?.limite ?? 0;
                        const denuncieiEu = info?.denuncieiEu ?? false;
                        const anulada = s.anulada; // flag autoritativa do banco
                        const souEu = s.user_id === user?.id;
                        // Posso denunciar: logado, participei da edição e não é a minha estatística.
                        const podeDenunciar = !!user && participei && !souEu;

                        return (
                          <li
                            key={s.id}
                            className={`rounded-lg border p-2 ${
                              anulada
                                ? 'border-destructive/40 bg-destructive/5'
                                : 'border-border/40 bg-muted/30'
                            }`}
                          >
                            {/* Linha principal: jogador + números */}
                            <div className="flex items-center gap-3">
                              {/* Avatar/nome levam ao perfil público do jogador */}
                              <Link
                                to={`/jogador/${s.user_id}`}
                                className="flex min-w-0 flex-1 items-center gap-3 transition-opacity hover:opacity-80"
                              >
                                <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-primary/10">
                                  {s.jogadorFoto ? (
                                    <img
                                      src={s.jogadorFoto}
                                      alt="Foto de perfil"
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <User className="h-8 w-8 p-2 text-primary" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <span className="block truncate text-sm">{s.jogadorNome || 'Usuário'}</span>
                                  {anulada && (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-destructive">
                                      <ShieldAlert className="h-3 w-3" /> Anulada por denúncias
                                    </span>
                                  )}
                                </div>
                              </Link>
                              <div className="flex shrink-0 items-center gap-2.5">
                                <Num label="PTS" valor={s.pontos} anulada={anulada} />
                                <Num label="AST" valor={s.assistencias} anulada={anulada} />
                                <Num label="REB" valor={s.rebotes} anulada={anulada} />
                                <Num label="3PT" valor={s.bolas_tres} anulada={anulada} />
                              </div>
                            </div>

                            {/* Linha de denúncia: contagem + ação (só aparece quando faz sentido) */}
                            {(podeDenunciar || denuncias > 0) && (
                              <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/40 pt-2">
                                <span className="text-[11px] text-muted-foreground">
                                  {denuncias > 0
                                    ? `${denuncias} de ${limite} denúncia${limite !== 1 ? 's' : ''} para anular`
                                    : 'Números suspeitos?'}
                                </span>
                                {podeDenunciar && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className={`h-7 px-2 text-[11px] ${
                                      denuncieiEu ? 'text-destructive' : 'text-muted-foreground'
                                    }`}
                                    disabled={denunciando === k || (anulada && !denuncieiEu)}
                                    onClick={() => alternarDenuncia(edition.id, s.user_id)}
                                  >
                                    <Flag
                                      className={`mr-1 h-3.5 w-3.5 ${denuncieiEu ? 'fill-destructive' : ''}`}
                                    />
                                    {denuncieiEu ? 'Retirar denúncia' : 'Denunciar'}
                                  </Button>
                                )}
                              </div>
                            )}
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

      {/* Formulário "meus números" (só do próprio jogador) */}
      {formCourt && (
        <StatsForm
          key={formCourt.id}
          open
          onOpenChange={(o) => !o && setFormCourt(null)}
          court={formCourt}
          seriesId={series.id}
          atual={minhaStat(formCourt.id)}
          onDone={carregar}
        />
      )}
    </>
  );
}
