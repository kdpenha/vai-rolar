import { ActivitySummary } from '@/types/activitySummary';
import { PlayerStat } from '@/types/playerStats';
import { Nivel } from '@/types/level';
import { getCourtById } from './getCourtById';
import { getPartidaStatsByCourt, agregarPelada } from './partidas';

/*
 * Monta o "resumo da pelada" (ActivitySummary) consumido pela arte de
 * compartilhamento. É a ETAPA 1 da feature "Compartilhar atividade"
 * (ver helpful/compartilhar-atividade-proposta.md): roda 100% no cliente e NÃO
 * depende de Capacitor nem de nada nativo — serve ao fluxo web e ao futuro app.
 *
 * NÃO cria queries novas: reaproveita a camada de services existente
 * (getCourtById -> jogo + confirmados; getStatsByCourt -> estatísticas por
 * jogador) e a fórmula de destaque do MVP (scoreDestaque). Toda a agregação
 * (duração, totais, MVP) é feita aqui, em memória.
 */

// Converte o data_hora/timestamp do Supabase em Date (mesmo tratamento do resto
// do app: troca o espaço por 'T' para o parser aceitar o formato do Postgres).
function toDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const d = new Date(value.replace(' ', 'T'));
  return Number.isNaN(d.getTime()) ? null : d;
}

// Duração em minutos entre started_at e ended_at; null se faltar/for inválida.
// Protege contra valores ausentes (pelada não finalizada) e negativos.
function calcDuracaoMin(startedAt: string | null, endedAt: string | null): number | null {
  const inicio = toDate(startedAt);
  const fim = toDate(endedAt);
  if (!inicio || !fim) return null;
  const minutos = Math.round((fim.getTime() - inicio.getTime()) / 60000);
  return minutos > 0 ? minutos : null;
}

/*
 * Carrega e agrega o resumo de uma pelada para a arte.
 *
 * @param courtId  id da pelada.
 * @param userId   usuário logado (opcional) — usado para "meus números" e para
 *                 saber se ele foi o MVP. Sem ele, meusNumeros = null e souMvp = false.
 * @returns        o ActivitySummary, ou null se a pelada não existir.
 */
export async function getActivitySummary(
  courtId: string,
  userId?: string | null,
): Promise<ActivitySummary | null> {
  // Reusa os services prontos: jogo + confirmados, e os lançamentos por partida.
  const [{ court, attendances }, stats] = await Promise.all([
    getCourtById(courtId),
    getPartidaStatsByCourt(courtId),
  ]);

  if (!court) return null;

  // Só lançamentos válidos entram em totais/MVP (partidas anuladas por denúncia saem).
  const validas = stats.filter((s) => !s.anulada);

  // Total da pelada: soma dos números de todos os jogadores (sobre todas as
  // partidas). O total segue sendo o número exibido na arte (pedido do autor).
  const totalPelada = validas.reduce(
    (acc, s) => ({
      pontos: acc.pontos + (s.pontos ?? 0),
      assistencias: acc.assistencias + (s.assistencias ?? 0),
      rebotes: acc.rebotes + (s.rebotes ?? 0),
      bolasTres: acc.bolasTres + (s.bolas_tres ?? 0),
      roubos: acc.roubos + (s.roubos ?? 0),
      tocos: acc.tocos + (s.tocos ?? 0),
    }),
    { pontos: 0, assistencias: 0, rebotes: 0, bolasTres: 0, roubos: 0, tocos: 0 },
  );

  // Agregado por MÉDIA (base do MVP — D9: "o total infla quem jogou mais").
  const agregado = agregarPelada(stats);
  const meuAgg = userId ? agregado.find((a) => a.userId === userId) ?? null : null;

  // Meus números da pelada = meus TOTAIS (soma das minhas partidas). A arte
  // mostra o total; o MVP é que é decidido pela média.
  const meusNumeros: PlayerStat | null = meuAgg
    ? {
        id: `${courtId}:${userId}`,
        series_id: court.series_id ?? null,
        court_id: courtId,
        user_id: userId!,
        pontos: meuAgg.total.pontos,
        assistencias: meuAgg.total.assistencias,
        bolas_tres: meuAgg.total.bolasTres,
        rebotes: meuAgg.total.rebotes,
        roubos: meuAgg.total.roubos,
        tocos: meuAgg.total.tocos,
        anulada: false,
        created_at: court.data_hora,
        updated_at: court.data_hora,
      }
    : null;

  // MVP da pelada = melhor MÉDIA (agregado já vem ordenado por score de média).
  const melhor = agregado[0] ?? null;

  // O bloco de MVP só vale para a arte quando o próprio usuário é o MVP.
  const souMvp = !!userId && !!melhor && melhor.userId === userId;

  return {
    courtId: court.id,
    nomeLocal: court.nome_local,
    label: court.label ?? null,
    nivel: court.nivel as Nivel,
    data: court.data_hora,
    duracaoMin: calcDuracaoMin(court.started_at ?? null, court.ended_at ?? null),
    participantes: attendances.length,
    fotoQuadra: court.photo_url ?? null,
    totalPelada,
    meusNumeros,
    souMvp,
    mvp: melhor ? { pontos: melhor.media.pontos, score: melhor.score } : null,
  };
}
