import { supabase } from '@/integrations/supabase/client';
import { scoreDestaque } from './weeklyMvp';
import {
  ProfileStats,
  ProfilePresenca,
  ProfileDesempenho,
  ProfileTendenciaPonto,
  MelhorJogo,
} from '@/types/profileStats';

/*
 * Estatísticas do PERFIL de um jogador (tela /perfil e /jogador/:id).
 *
 * Deriva tudo do que já existe, SEM tabela nova e com consultas LIMITADAS ao
 * próprio jogador (filtradas por user_id — nunca varre as tabelas inteiras):
 *   1. attendances do jogador        -> ids dos jogos em que entrou.
 *   2. courts desses ids             -> presença (quando, nível, se é série).
 *   3. player_stats do jogador       -> desempenho (só recorrentes; anulada=false).
 *
 * Observações importantes (ver helpful/plano-estatisticas-perfil.md):
 *   - DESEMPENHO só existe em peladas recorrentes; jogo avulso tem só presença.
 *   - As médias usam como denominador os JOGOS COM NÚMEROS INFORMADOS, não o
 *     total de presenças (número é opcional e auto-reportado).
 *   - Estatísticas anuladas por denúncias (anulada=true) não entram nos agregados;
 *     a contagem delas é exposta à parte como sinal de confiabilidade.
 */

// Converte o data_hora do Supabase (string) em Date de forma segura
// (mesmo tratamento do resto do app: troca o espaço por 'T').
function toDate(value: string): Date {
  return new Date(value.replace(' ', 'T'));
}

const PRESENCA_VAZIA: ProfilePresenca = {
  jogosDisputados: 0,
  jogosNoMes: 0,
  nivelPredominante: null,
  peladasRecorrentes: 0,
  porDiaSemana: [0, 0, 0, 0, 0, 0, 0],
};

const DESEMPENHO_VAZIO: ProfileDesempenho = {
  jogosComNumeros: 0,
  totais: { pontos: 0, assistencias: 0, rebotes: 0, bolasTres: 0, roubos: 0, tocos: 0 },
  medias: { pontos: 0, assistencias: 0, rebotes: 0, bolasTres: 0, roubos: 0, tocos: 0 },
  scoreTotal: 0,
  scoreMedio: 0,
  melhorJogo: null,
  anuladas: 0,
};

export async function getProfileStats(userId: string): Promise<ProfileStats> {
  const now = new Date();

  // Cabeçalho do perfil (dados básicos). Feito em paralelo com as presenças.
  const perfilPromise = supabase
    .from('profiles')
    .select('id, nome, position, photo_url, created_at')
    .eq('id', userId)
    .maybeSingle();

  // Presenças do jogador -> ids das edições em que entrou.
  const attPromise = supabase
    .from('attendances')
    .select('court_id')
    .eq('user_id', userId);

  const [{ data: perfilRow }, { data: atts }] = await Promise.all([perfilPromise, attPromise]);

  const perfil = perfilRow
    ? {
        id: perfilRow.id,
        nome: perfilRow.nome,
        position: perfilRow.position,
        photoUrl: perfilRow.photo_url,
        membroDesde: perfilRow.created_at,
      }
    : null;

  const courtIds = [...new Set((atts ?? []).map((a) => a.court_id))];

  // Sem presença alguma: devolve tudo zerado (mas com o cabeçalho, se existir).
  if (courtIds.length === 0) {
    return { perfil, presenca: PRESENCA_VAZIA, desempenho: DESEMPENHO_VAZIO, tendencia: [] };
  }

  // Dados dos jogos em que participou + estatísticas de desempenho + contagem de
  // anuladas, tudo em paralelo (consultas limitadas por ids/user_id).
  const [{ data: courts }, { data: stats }, { count: anuladas }] = await Promise.all([
    supabase.from('courts').select('id, data_hora, nivel, series_id').in('id', courtIds),
    supabase
      .from('partida_stats')
      .select('court_id, pontos, assistencias, bolas_tres, rebotes, roubos, tocos')
      .eq('user_id', userId)
      .eq('anulada', false),
    supabase
      .from('partida_stats')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('anulada', true),
  ]);

  const courtById = new Map((courts ?? []).map((c) => [c.id, c]));

  // ---------------------------------------------------------------------------
  // PRESENÇA — conta apenas jogos já ocorridos (data_hora <= agora). Jogo futuro
  // é confirmação, não jogo disputado.
  // ---------------------------------------------------------------------------
  const inicioMes = new Date(now.getFullYear(), now.getMonth(), 1);
  let jogosDisputados = 0;
  let jogosNoMes = 0;
  const seriesSet = new Set<string>();
  const nivelCount = new Map<string, number>();
  const porDiaSemana = [0, 0, 0, 0, 0, 0, 0];

  (courts ?? []).forEach((c) => {
    const d = toDate(c.data_hora);
    if (d > now) return; // jogo futuro: ainda não disputado
    jogosDisputados += 1;
    if (d >= inicioMes) jogosNoMes += 1;
    if (c.series_id) seriesSet.add(c.series_id);
    if (c.nivel) nivelCount.set(c.nivel, (nivelCount.get(c.nivel) ?? 0) + 1);
    porDiaSemana[d.getDay()] += 1;
  });

  // Nível predominante = o mais frequente entre os jogos disputados.
  let nivelPredominante: string | null = null;
  let maxNivel = 0;
  nivelCount.forEach((n, nivel) => {
    if (n > maxNivel) {
      maxNivel = n;
      nivelPredominante = nivel;
    }
  });

  const presenca: ProfilePresenca = {
    jogosDisputados,
    jogosNoMes,
    nivelPredominante,
    peladasRecorrentes: seriesSet.size,
    porDiaSemana,
  };

  // ---------------------------------------------------------------------------
  // DESEMPENHO — só peladas recorrentes, estatísticas não anuladas.
  // ---------------------------------------------------------------------------
  const valid = stats ?? [];
  const jogosComNumeros = valid.length;
  const totais = { pontos: 0, assistencias: 0, rebotes: 0, bolasTres: 0, roubos: 0, tocos: 0 };
  let scoreTotal = 0;
  let melhorJogo: MelhorJogo | null = null;
  const tendencia: ProfileTendenciaPonto[] = [];

  valid.forEach((s) => {
    const pontos = s.pontos ?? 0;
    const assistencias = s.assistencias ?? 0;
    const rebotes = s.rebotes ?? 0;
    const bolasTres = s.bolas_tres ?? 0;
    const roubos = s.roubos ?? 0;
    const tocos = s.tocos ?? 0;

    totais.pontos += pontos;
    totais.assistencias += assistencias;
    totais.rebotes += rebotes;
    totais.bolasTres += bolasTres;
    totais.roubos += roubos;
    totais.tocos += tocos;

    const score = scoreDestaque({ pontos, assistencias, bolasTres, rebotes, roubos, tocos });
    scoreTotal += score;

    const data = courtById.get(s.court_id)?.data_hora ?? null;

    // Ponto da tendência (só entra quando sabemos a data da edição).
    if (data) {
      tendencia.push({ courtId: s.court_id, data, pontos, assistencias, rebotes, bolasTres, score });
    }

    // Melhor jogo = maior score de destaque (desempate implícito: primeiro visto).
    if (!melhorJogo || score > melhorJogo.score) {
      melhorJogo = { courtId: s.court_id, data, pontos, score };
    }
  });

  // Ordena a tendência cronologicamente (mais antigo -> mais recente).
  tendencia.sort((a, b) => (a.data < b.data ? -1 : 1));

  // Média com 1 casa decimal; denominador = jogos com números informados.
  const media = (v: number) => (jogosComNumeros ? Math.round((v / jogosComNumeros) * 10) / 10 : 0);

  const desempenho: ProfileDesempenho = {
    jogosComNumeros,
    totais,
    medias: {
      pontos: media(totais.pontos),
      assistencias: media(totais.assistencias),
      rebotes: media(totais.rebotes),
      bolasTres: media(totais.bolasTres),
      roubos: media(totais.roubos),
      tocos: media(totais.tocos),
    },
    scoreTotal,
    scoreMedio: media(scoreTotal),
    melhorJogo,
    anuladas: anuladas ?? 0,
  };

  return { perfil, presenca, desempenho, tendencia };
}
