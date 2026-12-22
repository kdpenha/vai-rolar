import { supabase } from '@/integrations/supabase/client';

/*
 * Estatísticas AGREGADAS de uma pelada recorrente (Etapa 4).
 * Tudo derivado do que já existe (courts + attendances + player_stats), sem
 * tabela nova:
 *   - edicoesRealizadas: nº de edições que já ocorreram.
 *   - mediaConfirmados:  média de confirmados por edição.
 *   - jogadoresDistintos: quantos jogadores diferentes já apareceram.
 *   - frequencia:        ranking de presença (quem mais jogou).
 *   - rankings:          um top 3 por estatística (pontos, assistências,
 *                        rebotes e bolas de 3), para a Visão geral exibir cada
 *                        um com seu apelido (ex.: bolas de 3 -> "Curry").
 *
 * Consulta limitada às edições da própria série (bounded por court_id), sem
 * varrer tabelas inteiras.
 */

// Quantos jogadores aparecem em cada ranking de estatística.
const RANK_LIMITE = 3;

export interface PresencaRank {
  userId: string;
  nome: string | null;
  foto: string | null;
  presencas: number;
}

// Item de um ranking de estatística (um por jogador).
// `valor` é a MÉDIA POR PARTIDA daquele ranking (D4); `partidas` é em quantas
// partidas o jogador informou números (contexto/denominador da média).
export interface StatRankItem {
  userId: string;
  nome: string | null;
  foto: string | null;
  valor: number;
  partidas: number;
}

// Agrupa os quatro rankings de desempenho, cada um já cortado no top 3.
export interface StatRankings {
  pontos: StatRankItem[];
  assistencias: StatRankItem[];
  rebotes: StatRankItem[];
  bolasTres: StatRankItem[];
  roubos: StatRankItem[];
  tocos: StatRankItem[];
}

export interface SeriesStats {
  edicoesRealizadas: number;
  mediaConfirmados: number; // 1 casa decimal
  jogadoresDistintos: number;
  frequencia: PresencaRank[];
  rankings: StatRankings;
}

const RANKINGS_VAZIO: StatRankings = {
  pontos: [],
  assistencias: [],
  rebotes: [],
  bolasTres: [],
  roubos: [],
  tocos: [],
};

const VAZIO: SeriesStats = {
  edicoesRealizadas: 0,
  mediaConfirmados: 0,
  jogadoresDistintos: 0,
  frequencia: [],
  rankings: RANKINGS_VAZIO,
};

export async function getSeriesStats(seriesId: string): Promise<SeriesStats> {
  const now = new Date().toISOString();

  // Edições já realizadas (data_hora no passado) da série.
  const { data: editions } = await supabase
    .from('courts')
    .select('id')
    .eq('series_id', seriesId)
    .lte('data_hora', now);

  const edicoesRealizadas = editions?.length ?? 0;
  if (!editions || edicoesRealizadas === 0) return VAZIO;

  const courtIds = editions.map((e) => e.id);

  // Presenças (attendances) e estatísticas (player_stats) dessas edições.
  const [{ data: atts }, { data: stats }] = await Promise.all([
    supabase.from('attendances').select('user_id').in('court_id', courtIds),
    supabase
      .from('partida_stats')
      .select('user_id, pontos, assistencias, bolas_tres, rebotes, roubos, tocos')
      .in('court_id', courtIds)
      // Partidas anuladas por denúncias não entram nos rankings.
      .eq('anulada', false),
  ]);

  // Frequência de presença por jogador.
  const presencasPorUser = new Map<string, number>();
  (atts ?? []).forEach((a) => {
    presencasPorUser.set(a.user_id, (presencasPorUser.get(a.user_id) ?? 0) + 1);
  });

  const totalPresencas = atts?.length ?? 0;
  const mediaConfirmados = Math.round((totalPresencas / edicoesRealizadas) * 10) / 10;
  const jogadoresDistintos = presencasPorUser.size;

  // Totais de desempenho por jogador + nº de PARTIDAS (para a média — D4).
  type Tot = { pontos: number; assistencias: number; bolasTres: number; rebotes: number; roubos: number; tocos: number; partidas: number };
  const totPorUser = new Map<string, Tot>();
  (stats ?? []).forEach((s) => {
    const cur = totPorUser.get(s.user_id) ?? { pontos: 0, assistencias: 0, bolasTres: 0, rebotes: 0, roubos: 0, tocos: 0, partidas: 0 };
    cur.pontos += s.pontos ?? 0;
    cur.assistencias += s.assistencias ?? 0;
    cur.bolasTres += s.bolas_tres ?? 0;
    cur.rebotes += s.rebotes ?? 0;
    cur.roubos += s.roubos ?? 0;
    cur.tocos += s.tocos ?? 0;
    cur.partidas += 1;
    totPorUser.set(s.user_id, cur);
  });

  // Perfis de todos os envolvidos (presença e/ou estatística).
  const userIds = [...new Set([...presencasPorUser.keys(), ...totPorUser.keys()])];
  const { data: profiles } = userIds.length
    ? await supabase.from('profiles').select('id, nome, photo_url').in('id', userIds)
    : { data: [] as { id: string; nome: string; photo_url: string }[] };
  const perfil = new Map((profiles ?? []).map((p) => [p.id, { nome: p.nome, foto: p.photo_url }]));

  const frequencia: PresencaRank[] = [...presencasPorUser.entries()]
    .map(([userId, presencas]) => ({
      userId,
      nome: perfil.get(userId)?.nome ?? null,
      foto: perfil.get(userId)?.foto ?? null,
      presencas,
    }))
    .sort((a, b) => b.presencas - a.presencas);

  // Monta um ranking de uma estatística específica pela MÉDIA POR PARTIDA (D4):
  // soma do jogador ÷ nº de partidas dele (1 casa decimal), descarta quem zerou,
  // ordena do maior para o menor e corta no top RANK_LIMITE.
  function montarRanking(getTotal: (t: Tot) => number): StatRankItem[] {
    return [...totPorUser.entries()]
      .map(([userId, t]) => ({
        userId,
        nome: perfil.get(userId)?.nome ?? null,
        foto: perfil.get(userId)?.foto ?? null,
        valor: t.partidas ? Math.round((getTotal(t) / t.partidas) * 10) / 10 : 0,
        partidas: t.partidas,
      }))
      .filter((item) => item.valor > 0)
      .sort((a, b) => b.valor - a.valor)
      .slice(0, RANK_LIMITE);
  }

  const rankings: StatRankings = {
    pontos: montarRanking((t) => t.pontos),
    assistencias: montarRanking((t) => t.assistencias),
    rebotes: montarRanking((t) => t.rebotes),
    bolasTres: montarRanking((t) => t.bolasTres),
    roubos: montarRanking((t) => t.roubos),
    tocos: montarRanking((t) => t.tocos),
  };

  return { edicoesRealizadas, mediaConfirmados, jogadoresDistintos, frequencia, rankings };
}
