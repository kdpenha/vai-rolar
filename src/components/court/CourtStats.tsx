import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, User, Plus, Pencil, ShieldAlert, Trophy, Trash2, Lock, LockOpen, Drumstick, Swords, ChevronDown, Ban } from 'lucide-react';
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
  getPeladaReportsInfo,
  reportPeladaStat,
  unreportPeladaStat,
  PeladaReportInfo,
} from '@/services/supabase/peladaStatReports';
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
import PartidaConfronto from '@/components/court/PartidaConfronto';
import { peladaEncerrada } from '@/components/StatusBadge';
import { useRealtimeStats } from '@/hooks/use-realtime-stats';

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
  // Denúncias DA PELADA INTEIRA por jogador: `${user_id}` -> info (só quando encerrada).
  const [peladaReportsInfo, setPeladaReportsInfo] = useState<Map<string, PeladaReportInfo>>(new Map());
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
  // Partidas abertas (expandidas) — estilo "modal"/recolhível, pra não deixar a
  // tela gigante. Guardado por id. Por padrão só a última partida abre (init).
  const [openPartidas, setOpenPartidas] = useState<Set<string>>(new Set());
  const initOpenRef = useRef(false);
  // Seção "Média da pelada" aberta/fechada (também recolhível). Começa aberta.
  const [mediaAberta, setMediaAberta] = useState(true);

  // Só quem confirmou presença pode lançar/denunciar (espelha a RLS).
  const participei = !!user && attendances.some((a) => a.user_id === user.id);
  // Depois que a pelada encerra, trava: ninguém cria partida nem lança/edita.
  const encerrada = peladaEncerrada(court);

  // Recarrega tudo. `silent` evita piscar o skeleton (usado pelo Realtime, que
  // atualiza em segundo plano preservando o que o usuário abriu/digitou).
  const carregar = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      const [ps, st] = await Promise.all([
        getPartidasByCourt(court.id),
        getPartidaStatsByCourt(court.id),
      ]);
      const [reports, peladaReports, votes] = await Promise.all([
        getReportsInfo(ps.map((p) => p.id), court.id, user?.id),
        getPeladaReportsInfo(court.id, user?.id),
        getVotesInfo(court.id, user?.id),
      ]);
      setPartidas(ps);
      setStats(st);
      setReportsInfo(reports);
      setPeladaReportsInfo(peladaReports);
      setVotesInfo(votes);
      if (!silent) setLoading(false);
    },
    [court.id, user?.id],
  );

  useEffect(() => {
    carregar();
  }, [carregar]);

  // Realtime: atualiza partidas/lançamentos/denúncias/votos desta pelada sem
  // reload (F5), mesmo quando outra pessoa mexe — refetch SILENCIOSO.
  useRealtimeStats(() => carregar(true), { courtId: court.id });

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

  // Jogadores que lançaram ALGUM número na pelada (distintos, com nome/foto),
  // INCLUINDO os já anulados — base da denúncia da pelada inteira (que precisa
  // seguir mostrando quem foi anulado, para dar pra retirar o voto). Vêm do
  // agregado quando possível (nome/foto já resolvidos); anulados não entram no
  // agregado, então completamos a partir de `stats`.
  const jogadoresDaPelada = useMemo(() => {
    const m = new Map<string, { userId: string; nome: string | null; foto: string | null }>();
    stats.forEach((s) => {
      if (!m.has(s.user_id)) {
        m.set(s.user_id, { userId: s.user_id, nome: s.jogadorNome, foto: s.jogadorFoto });
      }
    });
    // Ordena por nome (estável) para a lista não "pular" a cada refetch.
    return [...m.values()].sort((a, b) => (a.nome ?? '').localeCompare(b.nome ?? ''));
  }, [stats]);

  // Na 1ª carga com partidas, abre só a ÚLTIMA (mais recente) por padrão — as
  // demais ficam recolhidas pra não esticar a tela. Depois disso, respeita o que
  // o usuário abriu/fechou (não reabre a cada recarregamento).
  useEffect(() => {
    if (!initOpenRef.current && partidas.length > 0) {
      initOpenRef.current = true;
      setOpenPartidas(new Set([partidas[partidas.length - 1].id]));
    }
  }, [partidas]);

  // Abre/fecha uma partida (toggle).
  const togglePartida = (id: string) =>
    setOpenPartidas((prev) => {
      const prox = new Set(prev);
      if (prox.has(id)) prox.delete(id);
      else prox.add(id);
      return prox;
    });

  // Placar de um lado numa partida (soma dos pontos NÃO anulados) — usado no
  // resumo do cabeçalho quando a partida está recolhida.
  const placarLado = (lista: PartidaStatComJogador[], lado: 'A' | 'B') =>
    lista.filter((s) => s.lado === lado && !s.anulada).reduce((acc, s) => acc + (s.pontos ?? 0), 0);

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

  // Jogadores que lançaram números mas NÃO aparecem no agregado por estarem com
  // TODAS as partidas anuladas (ex.: anulados pela denúncia da pelada inteira).
  // Somem da média/MVP, mas seguem listados (riscados) para dar pra retirar o voto.
  const anuladosForaDoAgregado = useMemo(() => {
    const noAgregado = new Set(agregado.map((a) => a.userId));
    return jogadoresDaPelada.filter((j) => !noAgregado.has(j.userId));
  }, [agregado, jogadoresDaPelada]);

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

  // Denuncia (ou retira) a estatística de outro jogador na PELADA INTEIRA (só
  // depois que a pelada encerra). Ao atingir o limite, anula TODAS as partidas
  // dele na pelada. A chave de "em andamento" é o próprio user_id do alvo.
  const alternarDenunciaPelada = async (targetUserId: string) => {
    if (!user) return;
    const jaDenunciei = peladaReportsInfo.get(targetUserId)?.denuncieiEu ?? false;
    setDenunciando(`pelada:${targetUserId}`);
    const acao = jaDenunciei ? unreportPeladaStat : reportPeladaStat;
    const { error } = await acao({ courtId: court.id, targetUserId, reporterId: user.id });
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

  // Botão (ou contagem) da DENÚNCIA DA PELADA INTEIRA de um jogador — fica AO LADO
  // dos votos de fominha/joga sujo, mas só DEPOIS que a pelada encerra. Ao atingir
  // o limite de votos, ANULA TODAS as partidas do jogador na pelada (some da
  // média/MVP de uma vez). Retorna null antes do fim da pelada.
  const renderDenunciaPelada = (targetUserId: string) => {
    if (!encerrada) return null;
    const info = peladaReportsInfo.get(targetUserId);
    const denuncias = info?.denuncias ?? 0;
    const limite = info?.limite ?? 0;
    const denuncieiEu = info?.denuncieiEu ?? false;
    const souEu = targetUserId === user?.id;
    const podeDenunciar = !!user && participei && !souEu;
    const k = `pelada:${targetUserId}`;
    if (podeDenunciar) {
      return (
        <Button
          variant="ghost"
          size="sm"
          className={`h-7 px-2 text-[11px] ${denuncieiEu ? 'text-destructive' : 'text-muted-foreground hover:text-destructive'}`}
          disabled={denunciando === k}
          onClick={() => alternarDenunciaPelada(targetUserId)}
          title={
            denuncias > 0
              ? `${denuncias}/${limite} para anular toda a estatística da pelada`
              : 'Denunciar a estatística desta pelada — no limite de votos, anula tudo do jogador'
          }
        >
          <Ban className={`mr-1 h-3.5 w-3.5 ${denuncieiEu ? 'fill-destructive/20' : ''}`} />
          Anular{denuncias > 0 ? ` (${denuncias}/${limite})` : ''}
        </Button>
      );
    }
    // Não participante (ou eu mesmo): só mostra a contagem, se houver.
    return denuncias > 0 ? (
      <span className="inline-flex items-center gap-1 text-[11px] text-destructive">
        <Ban className="h-3.5 w-3.5" /> Anular ({denuncias}/{limite})
      </span>
    ) : null;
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
          {/* MÉDIA DA PELADA — a visão principal (cestinha/MVP por média). Recolhível. */}
          {(agregado.length > 0 || anuladosForaDoAgregado.length > 0) && (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setMediaAberta((v) => !v)}
                className="flex w-full items-center gap-2 rounded-md py-0.5 text-left transition-opacity hover:opacity-80"
              >
                <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${mediaAberta ? 'rotate-180' : ''}`} />
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Média por partida na pelada
                </h3>
                {/* Quando fechada, resume o MVP (líder por média). */}
                {!mediaAberta && agregado[0] && (
                  <span className="ml-auto inline-flex items-center gap-1 truncate text-[10px] font-semibold text-primary">
                    <Trophy className="h-3 w-3 shrink-0" /> {agregado[0].nome || 'Usuário'}
                  </span>
                )}
              </button>
              {mediaAberta && (
                <>
              <ul className="space-y-1.5">
                {agregado.map((a) => {
                  const ehMvp = a.userId === mvpUserId;
                  const souEu = a.userId === user?.id;
                  // Participante (que não seja eu) pode votar fominha/joga sujo.
                  const podeVotar = !!user && participei && !souEu;
                  const votosFominha = votesInfo.get(voteKey('fominha', a.userId))?.votos ?? 0;
                  const votosJogaSujo = votesInfo.get(voteKey('joga_sujo', a.userId))?.votos ?? 0;
                  // Mostra a faixa se dá pra votar/denunciar ou se já há voto/penalidade/denúncia.
                  const peladaDenuncias = peladaReportsInfo.get(a.userId)?.denuncias ?? 0;
                  const mostrarVotos =
                    podeVotar || votosFominha > 0 || votosJogaSujo > 0 || a.penalidade > 0 ||
                    (encerrada && peladaDenuncias > 0);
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
                          {/* Denúncia da pelada inteira — ao lado dos votos (só após encerrar). */}
                          {renderDenunciaPelada(a.userId)}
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
              {/* Jogadores com a estatística da pelada ANULADA (somem da média/MVP);
                  seguem listados riscados pra ainda dar pra retirar a denúncia. */}
              {anuladosForaDoAgregado.length > 0 && (
                <ul className="space-y-1.5">
                  {anuladosForaDoAgregado.map((j) => (
                    <li
                      key={j.userId}
                      className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-2"
                    >
                      <Link
                        to={`/jogador/${j.userId}`}
                        className="flex min-w-0 flex-1 items-center gap-2 transition-opacity hover:opacity-80"
                      >
                        <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-primary/10">
                          {j.foto ? (
                            <img src={j.foto} alt="Foto de perfil" className="h-full w-full object-cover" />
                          ) : (
                            <User className="h-8 w-8 p-2 text-primary" />
                          )}
                        </div>
                        <span className="truncate text-sm line-through opacity-60">{j.nome || 'Usuário'}</span>
                      </Link>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded border border-destructive/40 bg-destructive/15 px-1.5 py-0.5 text-[10px] font-semibold text-destructive">
                        <Ban className="h-3 w-3" /> estatística anulada
                      </span>
                      {renderDenunciaPelada(j.userId)}
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-[10px] text-muted-foreground">
                Números acima = média por partida. No fim do basquete, quem jogou escolhe{' '}
                <strong>um Fominha</strong> e <strong>um Joga sujo</strong> — cada voto recebido tira peso na
                corrida de MVP (2 votos −10%, 3 votos −15%, 4+ votos −20%; 1 voto ainda não penaliza).
                {encerrada && (
                  <>
                    {' '}Com a pelada encerrada, o botão <strong>Anular</strong> denuncia a estatística do jogador
                    na <strong>pelada inteira</strong> — ao chegar no limite de votos (3 ou metade dos presentes),
                    tudo dele é anulado.
                  </>
                )}
              </p>
                </>
              )}
            </div>
          )}

          {/* PARTIDAS — cada uma com seus lançamentos (números crus + denúncia). */}
          <div className="space-y-3 pt-1">
            {partidas.map((p) => {
              const lista = statsPorPartida.get(p.id) ?? [];
              const meu = meuStat(p.id);
              const minhaAnulada = !!meu?.anulada;
              const aberta = openPartidas.has(p.id);
              const placarA = placarLado(lista, 'A');
              const placarB = placarLado(lista, 'B');
              return (
                <div key={p.id} className="rounded-lg border border-border/40">
                  {/* Cabeçalho da partida — clicável pra abrir/fechar (recolhível). */}
                  <div className="flex items-center justify-between gap-2 border-b border-border/40 px-2.5 py-1.5">
                    <button
                      type="button"
                      onClick={() => togglePartida(p.id)}
                      className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-sm font-semibold transition-opacity hover:opacity-80"
                      aria-expanded={aberta}
                    >
                      <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${aberta ? 'rotate-180' : ''}`} />
                      Partida {p.numero}
                      <span className="text-[10px] font-normal text-muted-foreground">até {p.ponto_alvo}</span>
                      {/* Resumo do placar (sempre visível, útil quando recolhida). */}
                      {(placarA > 0 || placarB > 0) && (
                        <span className="ml-1 shrink-0 text-xs font-bold tabular-nums">
                          <span className="text-team-a">{placarA}</span>
                          <span className="text-muted-foreground"> × </span>
                          <span className="text-team-b">{placarB}</span>
                        </span>
                      )}
                      {p.status === 'encerrada' && (
                        <span className="rounded border border-border/50 bg-muted px-1 text-[9px] font-semibold uppercase text-muted-foreground">
                          encerrada
                        </span>
                      )}
                    </button>
                    <div className="flex shrink-0 items-center gap-1">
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

                  {/* Lançamentos da partida — visual de CONFRONTO (Time A x B,
                      placar em destaque, fotos lado a lado + tabelinha). Só
                      renderiza quando a partida está ABERTA (recolhível). */}
                  {aberta && (
                    <PartidaConfronto
                      partida={p}
                      stats={lista}
                      meId={user?.id}
                      participei={participei}
                      reportsInfo={reportsInfo}
                      denunciando={denunciando}
                      onDenunciar={(targetUserId) => alternarDenuncia(p.id, targetUserId)}
                    />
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
