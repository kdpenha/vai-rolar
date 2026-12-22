import { ActivitySummary } from '@/types/activitySummary';
import { PlayerStat } from '@/types/playerStats';
import { Nivel } from '@/types/level';
import { getCourtById } from './getCourtById';
import { getStatsByCourt } from './playerStats';
import { scoreDestaque } from './weeklyMvp';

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
  // Reusa os services prontos: jogo + confirmados, e estatísticas por jogador.
  const [{ court, attendances }, stats] = await Promise.all([
    getCourtById(courtId),
    getStatsByCourt(courtId),
  ]);

  if (!court) return null;

  // Só estatísticas válidas entram em totais/MVP (anuladas por denúncia saem).
  const validas = stats.filter((s) => !s.anulada);

  // Total da pelada: soma dos números de todos os jogadores válidos.
  const totalPelada = validas.reduce(
    (acc, s) => ({
      pontos: acc.pontos + (s.pontos ?? 0),
      assistencias: acc.assistencias + (s.assistencias ?? 0),
      rebotes: acc.rebotes + (s.rebotes ?? 0),
      bolasTres: acc.bolasTres + (s.bolas_tres ?? 0),
    }),
    { pontos: 0, assistencias: 0, rebotes: 0, bolasTres: 0 },
  );

  // Meus números desta pelada (a linha do próprio usuário, se informou).
  const meusNumeros: PlayerStat | null = userId
    ? (stats.find((s) => s.user_id === userId) ?? null)
    : null;

  // MVP da pelada = maior score de destaque entre as estatísticas válidas
  // (mesma fórmula do MVP semanal, mas sobre os números brutos deste único jogo).
  // Desempate por pontos, coerente com o resto do app.
  let melhor: { userId: string; pontos: number; score: number } | null = null;
  validas.forEach((s) => {
    const score = scoreDestaque({
      pontos: s.pontos ?? 0,
      assistencias: s.assistencias ?? 0,
      bolasTres: s.bolas_tres ?? 0,
      rebotes: s.rebotes ?? 0,
    });
    if (
      !melhor ||
      score > melhor.score ||
      (score === melhor.score && (s.pontos ?? 0) > melhor.pontos)
    ) {
      melhor = { userId: s.user_id, pontos: s.pontos ?? 0, score };
    }
  });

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
    mvp: melhor ? { pontos: melhor.pontos, score: melhor.score } : null,
  };
}
