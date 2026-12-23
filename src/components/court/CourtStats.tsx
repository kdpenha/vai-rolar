import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, User, Plus, Pencil, Flag, ShieldAlert, Trophy, Trash2, Lock, LockOpen, Drumstick, Swords } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/hooks/use-toast';
import { Court } from '@/types/court';
import { Attendance } from '@/types/attendance';
import { Partida } from '@/types/partida';
import { PartidaStatComJogador } from '@/types/partidaStats';
import {
  getPartidasByCourt,
  getPartidaStatsByCourt,
  agregarPelada,
  createPartida,
  setPartidaStatus,
  deletePartida,
} from '@/services/supabase/partidas';
import {
  getReportsInfo,
  reportStat,
  unreportStat,
  reportKey,
  StatReportInfo,
} from '@/services/supabase/statReports';
import {
  getVotesInfo,
  castVote,
  removeVote,
  penaltyByUser,
  voteKey,
  meuVotoPorCategoria,
} from '@/services/supabase/peladaVotes';
import { CategoriaVoto, VotoCategoriaInfo, ROTULO_CATEGORIA } from '@/types/peladaVotes';
import PartidaStatsForm from '@/components/stats/PartidaStatsForm';
import { peladaEncerrada } from '@/components/StatusBadge';

/*
 * CourtStats — seção de estatísticas de UMA pelada (avulsa ou recorrente), na
 * página do jogo (/jogo/:id). Modelo por PARTIDA (ver
 * helpful/estatisticas-por-partida.md):
 *
 *   - O dono/admin da pelada (canManage — D3) CRIA cada partida (jogo até X
 *     pontos, X configurável — D2) e pode encerrá-la/excluí-la.
 *   - Cada participante lança os PRÓPRIOS números por partida (auto-lançamento,
 *     D1), escolhendo o time A/B (D8); o teto por time é garantido no banco.
 *   - A VISÃO PRINCIPAL é a MÉDIA por partida (D4): cestinha/MVP da pelada saem da
 *     média, não do total (que fica como contexto — "o total infla quem jogou
 *     mais", D9).
 *   - DENÚNCIA é por partida (D5): cada lançamento tem botão "Denunciar"; ao
 *     atingir o limite, aquele lançamento é anulado e sai da média/MVP.
 *   - VOTAÇÃO de "fominha" e "joga sujo" (prêmios negativos da pelada): no fim do
 *     basquete, quem participou vota em outro jogador. O nº de votos vira uma
 *     PERDA percentual na corrida de MVP (1–2 votos −3%, 3 votos −5%, 4+ votos
 *     −7%; as duas categorias somam). Ver src/services/supabase/peladaVotes.tsx.
 *
 * "Participou" = tem presença confirmada (attendances). A permissão real é a RLS.
 */

interface Props {
  court: Court;
  attendances: Attendance[]; // confirmados deste jogo
  canManage: boolean;        // dono da pelada ou gerente da série (cria/encerra partidas)
}

// Célula compacta de um número (mostra "–" quando não informado; risca se anulada).
function Num({ label, valor, anulada }: { label: string; valor: number | null; anulada?: boolean }) {
  return (
    <div className="text-center">
      <div className={`text-sm font-bold leading-none text-primary ${anulada ? 'line-through opacity-50' : ''}`}>
        {valor != null ? valor : '–'}
      </div>
      <div className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
    </div>
  );
}

export default function CourtStats({ court, attendances, canManage }: Props) {
  const { user } = useAuth();

  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [stats, setStats] = useState<PartidaStatComJogador[]>([]);
  // Denúncias por (partida, jogador): `${partida_id}:${user_id}` -> info.
  const [reportsInfo, setReportsInfo] = useState<Map<string, StatReportInfo>>(new Map());
  // Votos de fominha/joga sujo por (categoria, jogador): `${categoria}:${user_id}` -> info.
  const [votesInfo, setVotesInfo] = useState<Map<string, VotoCategoriaInfo>>(new Map());
  const [loading, setLoading] = useState(true);
  // Partida cujo formulário "meus números" está aberto.
  const [formPartida, setFormPartida] = useState<Partida | null>(null);
  // Alvo (pontos) da próxima partida a criar (D2 — configurável, default 16).
  const [novoAlvo, setNovoAlvo] = useState('16');
  const [criando, setCriando] = useState(false);
  // Chave da denúncia em andamento (desabilita o botão enquanto grava).
  const [denunciando, setDenunciando] = useState<string | null>(null);
  // Chave do voto (fominha/joga sujo) em andamento (desabilita o botão enquanto grava).
  const [votando, setVotando] = useState<string | null>(null);

  // Só quem confirmou presença pode lançar/denunciar (espelha a RLS).
  const participei = !!user && attendances.some((a) => a.user_id === user.id);
  // Depois que a pelada encerra, trava: ninguém cria partida nem lança/edita.
  const encerrada = peladaEncerrada(court);

  const carregar = async () => {
    setLoading(true);
    const [ps, st] = await Promise.all([
      getPartidasByCourt(court.id),
      getPartidaStatsByCourt(court.id),
    ]);
    const [reports, votes] = await Promise.all([
      getReportsInfo(ps.map((p) => p.id), court.id, user?.id),
      getVotesInfo(court.id, user?.id),
    ]);
    setPartidas(ps);
    setStats(st);
    setReportsInfo(reports);
    setVotesInfo(votes);
    setLoading(false);
  };

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [court.id, user?.id]);

  // Lançamentos agrupados por partida.
  const statsPorPartida = useMemo(() => {
    const m = new Map<string, PartidaStatComJogador[]>();
    stats.forEach((s) => {
      const lista = m.get(s.partida_id) ?? [];
      lista.push(s);
      m.set(s.partida_id, lista);
    });
    // Dentro de cada partida: válidas primeiro, depois por pontos desc.
    m.forEach((lista) =>
      lista.sort((a, b) => {
        if (a.anulada !== b.anulada) return a.anulada ? 1 : -1;
        return (b.pontos ?? -1) - (a.pontos ?? -1);
      }),
    );
    return m;
  }, [stats]);

  // Penalidade de MVP por jogador (votos de fominha/joga sujo).
  const penalidadePorUser = useMemo(() => penaltyByUser(votesInfo), [votesInfo]);
  // Meu voto atual em cada categoria (um por categoria): { fominha, joga_sujo }.
  const meuVoto = useMemo(() => meuVotoPorCategoria(votesInfo), [votesInfo]);

  // Agregado da pelada por MÉDIA (visão principal / MVP da pelada), já com a
  // penalidade dos votos aplicada ao score que ordena o ranking.
  const agregado = useMemo(
    () => agregarPelada(stats, penalidadePorUser),
    [stats, penalidadePorUser],
  );
  const mvpUserId = agregado[0]?.userId ?? null;

  // Meu lançamento numa partida (para pré-preencher o form e rotular o botão).
  const meuStat = (partidaId: string) =>
    statsPorPartida.get(partidaId)?.find((s) => s.user_id === user?.id) ?? null;

  const criarPartida = async () => {
    if (!user) return;
    const alvo = Math.max(1, Math.min(200, Math.floor(Number(novoAlvo) || 16)));
    setCriando(true);
    const { error } = await createPartida({
      courtId: court.id,
      seriesId: court.series_id ?? null,
      createdBy: user.id,
      pontoAlvo: alvo,
    });
    setCriando(false);
    if (error) {
      toast({ title: 'Erro ao criar partida', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: 'Partida criada!' });
    carregar();
  };

  const alternarStatusPartida = async (p: Partida) => {
    const novo = p.status === 'encerrada' ? 'em_andamento' : 'encerrada';
    const { error } = await setPartidaStatus(p.id, novo);
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      return;
    }
    carregar();
  };

  const excluirPartida = async (p: Partida) => {
    const { error } = await deletePartida(p.id);
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: `Partida ${p.numero} excluída` });
    carregar();
  };

  // Denuncia (ou retira a denúncia) do lançamento de outro jogador numa partida.
  const alternarDenuncia = async (partidaId: string, targetUserId: string) => {
    if (!user) return;
    const k = reportKey(partidaId, targetUserId);
    const jaDenunciei = reportsInfo.get(k)?.denuncieiEu ?? false;
    setDenunciando(k);
    const acao = jaDenunciei ? unreportStat : reportStat;
    const { error } = await acao({ partidaId, courtId: court.id, targetUserId, reporterId: user.id });
    setDenunciando(null);
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: jaDenunciei ? 'Denúncia retirada' : 'Denúncia registrada' });
    carregar();
  };

  // Vota em fominha/joga sujo. Um voto por categoria: clicar no jogador que já é
  // o meu voto RETIRA; clicar em outro MOVE o voto para ele (castVote apaga o
  // anterior antes de inserir).
  const alternarVoto = async (categoria: CategoriaVoto, targetUserId: string) => {
    if (!user) return;
    const jaEraEsse = meuVoto[categoria] === targetUserId;
    const tinhaOutro = !!meuVoto[categoria] && !jaEraEsse;
    setVotando(voteKey(categoria, targetUserId));
    const { error } = await (jaEraEsse
      ? removeVote({ courtId: court.id, categoria, voterId: user.id })
      : castVote({ courtId: court.id, seriesId: court.series_id ?? null, categoria, targetUserId, voterId: user.id }));
    setVotando(null);
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      return;
    }
    const rotulo = ROTULO_CATEGORIA[categoria];
    toast({
      title: jaEraEsse
        ? `Voto de "${rotulo}" retirado`
        : tinhaOutro
          ? `Voto de "${rotulo}" movido`
          : `Voto de "${rotulo}" registrado`,
    });
    carregar();
  };

  return (
    <section id="estatisticas" className="scroll-mt-20 space-y-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <BarChart3 className="h-5 w-5 text-primary" /> Estatísticas
      </h2>
      <p className="text-sm text-muted-foreground">
        A pelada é dividida em <strong>partidas</strong>. Cada jogador informa seus números por partida
        (pontos, assistências, rebotes, bolas de 3, roubos e tocos). A exibição é pela <strong>média por partida</strong> —
        o total fica como contexto.
      </p>

      {/* Gestão de partidas (só dono/admin, enquanto a pelada não encerrou). */}
      {canManage && !encerrada && (
        <div className="flex flex-wrap items-end gap-2 rounded-lg border border-border/40 bg-muted/30 p-2.5">
          <label className="space-y-1">
            <span className="block text-[11px] font-medium text-muted-foreground">Jogo até (pontos)</span>
            <Input
              type="number"
              min={1}
              max={200}
              inputMode="numeric"
              value={novoAlvo}
              onChange={(e) => setNovoAlvo(e.target.value)}
              className="h-9 w-24 text-center"
            />
          </label>
          <Button size="sm" disabled={criando} onClick={criarPartida}>
            <Plus className="mr-1 h-4 w-4" /> Nova partida
          </Button>
        </div>
      )}

      {/* Pelada encerrada: números travados. */}
      {encerrada && (
        <p className="text-xs text-muted-foreground">Pelada encerrada — os números ficam travados.</p>
      )}

      {loading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : partidas.length === 0 ? (
        <p className="py-4 text-center text-xs text-muted-foreground">
          {canManage
            ? 'Nenhuma partida ainda. Crie a primeira partida para o pessoal lançar os números.'
            : 'As partidas ainda não foram criadas pelo organizador.'}
        </p>
      ) : (
        <>
          {/* MÉDIA DA PELADA — a visão principal (cestinha/MVP por média). */}
          {agregado.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Média por partida na pelada
              </h3>
              <ul className="space-y-1.5">
                {agregado.map((a) => {
                  const ehMvp = a.userId === mvpUserId;
                  const souEu = a.userId === user?.id;
                  // Participante (que não seja eu) pode votar fominha/joga sujo.
                  const podeVotar = !!user && participei && !souEu;
                  const votosFominha = votesInfo.get(voteKey('fominha', a.userId))?.votos ?? 0;
                  const votosJogaSujo = votesInfo.get(voteKey('joga_sujo', a.userId))?.votos ?? 0;
                  // Mostra a faixa de votos se dá pra votar ou se já há voto/penalidade.
                  const mostrarVotos = podeVotar || votosFominha > 0 || votosJogaSujo > 0 || a.penalidade > 0;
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

                      {/* Votação de fominha / joga sujo + penalidade de MVP. */}
                      {mostrarVotos && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-border/40 pt-1.5">
                          {([
                            { cat: 'fominha' as CategoriaVoto, votos: votosFominha, Icon: Drumstick },
                            { cat: 'joga_sujo' as CategoriaVoto, votos: votosJogaSujo, Icon: Swords },
                          ]).map(({ cat, votos, Icon }) => {
                            const k = voteKey(cat, a.userId);
                            const voteiEu = votesInfo.get(k)?.voteiEu ?? false;
                            const rotulo = ROTULO_CATEGORIA[cat];
                            if (podeVotar) {
                              return (
                                <Button
                                  key={cat}
                                  variant="ghost"
                                  size="sm"
                                  className={`h-7 px-2 text-[11px] ${voteiEu ? 'text-destructive' : 'text-muted-foreground'}`}
                                  disabled={votando === k}
                                  onClick={() => alternarVoto(cat, a.userId)}
                                >
                                  <Icon className={`mr-1 h-3.5 w-3.5 ${voteiEu ? 'fill-destructive/20' : ''}`} />
                                  {rotulo}{votos > 0 ? ` (${votos})` : ''}
                                </Button>
                              );
                            }
                            // Não participante (ou eu mesmo): só mostra a contagem.
                            return votos > 0 ? (
                              <span key={cat} className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                <Icon className="h-3.5 w-3.5" /> {rotulo} ({votos})
                              </span>
                            ) : null;
                          })}
                          {a.penalidade > 0 && (
                            <span
                              className="ml-auto rounded border border-destructive/40 bg-destructive/15 px-1.5 py-0.5 text-[10px] font-semibold text-destructive"
                              title="Perda na corrida de MVP por votos de fominha/joga sujo"
                            >
                              −{Math.round(a.penalidade * 100)}% MVP
                            </span>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="text-[10px] text-muted-foreground">
                Números acima = média por partida. No fim do basquete, quem jogou escolhe{' '}
                <strong>um Fominha</strong> e <strong>um Joga sujo</strong> — cada voto recebido tira peso na
                corrida de MVP (2 votos −10%, 3 votos −15%, 4+ votos −20%; 1 voto ainda não penaliza).
              </p>
            </div>
          )}

          {/* PARTIDAS — cada uma com seus lançamentos (números crus + denúncia). */}
          <div className="space-y-3 pt-1">
            {partidas.map((p) => {
              const lista = statsPorPartida.get(p.id) ?? [];
              const meu = meuStat(p.id);
              const minhaAnulada = !!meu?.anulada;
              return (
                <div key={p.id} className="rounded-lg border border-border/40">
                  {/* Cabeçalho da partida */}
                  <div className="flex items-center justify-between gap-2 border-b border-border/40 px-2.5 py-1.5">
                    <span className="flex items-center gap-1.5 text-sm font-semibold">
                      Partida {p.numero}
                      <span className="text-[10px] font-normal text-muted-foreground">até {p.ponto_alvo}</span>
                      {p.status === 'encerrada' && (
                        <span className="rounded border border-border/50 bg-muted px-1 text-[9px] font-semibold uppercase text-muted-foreground">
                          encerrada
                        </span>
                      )}
                    </span>
                    <div className="flex items-center gap-1">
                      {/* Lançar/editar meus números — confirmado e pelada não encerrada. */}
                      {participei && !encerrada &&
                        (minhaAnulada ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-destructive">
                            <ShieldAlert className="h-3.5 w-3.5" /> anulada
                          </span>
                        ) : (
                          <Button variant="ghost" size="sm" className="h-7 px-2 text-[11px]"
                            onClick={() => setFormPartida(p)}>
                            {meu ? <Pencil className="mr-1 h-3.5 w-3.5" /> : <Plus className="mr-1 h-3.5 w-3.5" />}
                            {meu ? 'Editar' : 'Lançar'}
                          </Button>
                        ))}
                      {/* Gestão (dono/admin): encerrar/reabrir e excluir. */}
                      {canManage && !encerrada && (
                        <>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground"
                            title={p.status === 'encerrada' ? 'Reabrir partida' : 'Encerrar partida'}
                            onClick={() => alternarStatusPartida(p)}>
                            {p.status === 'encerrada' ? <LockOpen className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                            title="Excluir partida" onClick={() => excluirPartida(p)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Lançamentos da partida */}
                  {lista.length === 0 ? (
                    <p className="px-2.5 py-3 text-center text-[11px] text-muted-foreground">
                      Ninguém lançou números nesta partida ainda.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border/40">
                      {lista.map((s) => {
                        const k = reportKey(p.id, s.user_id);
                        const info = reportsInfo.get(k);
                        const denuncias = info?.denuncias ?? 0;
                        const limite = info?.limite ?? 0;
                        const denuncieiEu = info?.denuncieiEu ?? false;
                        const anulada = s.anulada;
                        const souEu = s.user_id === user?.id;
                        const podeDenunciar = !!user && participei && !souEu;
                        return (
                          <li key={s.id} className={`p-2 ${anulada ? 'bg-destructive/5' : ''}`}>
                            <div className="flex items-center gap-3">
                              <Link to={`/jogador/${s.user_id}`}
                                className="flex min-w-0 flex-1 items-center gap-2.5 transition-opacity hover:opacity-80">
                                <div className="h-7 w-7 shrink-0 overflow-hidden rounded-full bg-primary/10">
                                  {s.jogadorFoto ? (
                                    <img src={s.jogadorFoto} alt="Foto de perfil" className="h-full w-full object-cover" />
                                  ) : (
                                    <User className="h-7 w-7 p-1.5 text-primary" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <span className="flex items-center gap-1 truncate text-[13px]">
                                    {s.jogadorNome || 'Usuário'}
                                    {s.lado && (
                                      <span className="rounded border border-primary/40 bg-primary/15 px-1 text-[9px] font-semibold text-primary">
                                        Time {s.lado}
                                      </span>
                                    )}
                                  </span>
                                  {anulada && (
                                    <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase text-destructive">
                                      <ShieldAlert className="h-3 w-3" /> anulada
                                    </span>
                                  )}
                                </div>
                              </Link>
                              <div className="flex shrink-0 items-center gap-1.5">
                                <Num label="PTS" valor={s.pontos} anulada={anulada} />
                                <Num label="AST" valor={s.assistencias} anulada={anulada} />
                                <Num label="REB" valor={s.rebotes} anulada={anulada} />
                                <Num label="3PT" valor={s.bolas_tres} anulada={anulada} />
                                <Num label="ROU" valor={s.roubos} anulada={anulada} />
                                <Num label="TOC" valor={s.tocos} anulada={anulada} />
                              </div>
                            </div>
                            {(podeDenunciar || denuncias > 0) && (
                              <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-border/40 pt-1.5">
                                <span className="text-[11px] text-muted-foreground">
                                  {denuncias > 0
                                    ? `${denuncias} de ${limite} denúncia${limite !== 1 ? 's' : ''} para anular`
                                    : 'Números suspeitos?'}
                                </span>
                                {podeDenunciar && (
                                  <Button variant="ghost" size="sm"
                                    className={`h-7 px-2 text-[11px] ${denuncieiEu ? 'text-destructive' : 'text-muted-foreground'}`}
                                    disabled={denunciando === k || (anulada && !denuncieiEu)}
                                    onClick={() => alternarDenuncia(p.id, s.user_id)}>
                                    <Flag className={`mr-1 h-3.5 w-3.5 ${denuncieiEu ? 'fill-destructive' : ''}`} />
                                    {denuncieiEu ? 'Retirar' : 'Denunciar'}
                                  </Button>
                                )}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Formulário "meus números" de uma partida. */}
      {formPartida && (
        <PartidaStatsForm
          key={formPartida.id}
          open
          onOpenChange={(o) => !o && setFormPartida(null)}
          partida={formPartida}
          seriesId={court.series_id ?? null}
          atual={meuStat(formPartida.id)}
          onDone={carregar}
        />
      )}
    </section>
  );
}
