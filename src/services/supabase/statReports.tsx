import { supabase } from '@/integrations/supabase/client';

/*
 * Camada de acesso a dados das DENÚNCIAS de estatística (stat_reports).
 *
 * D5 (ver helpful/estatisticas-por-partida.md): a denúncia é POR PARTIDA. Cada
 * lançamento de partida tem um botão "Denunciar"; quem participou da pelada pode
 * denunciar os números de outro jogador NAQUELA partida. Quando as denúncias
 * atingem o limite, a estatística daquela partida é ANULADA (a flag
 * partida_stats.anulada é mantida por trigger no banco; aqui calculamos a mesma
 * regra para exibir contagem/limite).
 *
 * REGRA (idêntica à do banco, ver 20261222_estatisticas_partidas.sql):
 *   anulada ⇔ denúncias >= least(3, ceil(participantes_da_pelada / 2))
 *   (3 denúncias OU metade — >= 50% — dos presentes na pelada, o que vier primeiro).
 */

/*
 * Mínimo de denúncias para anular, dado o nº de participantes da pelada.
 * Espelha `least(3, ceil(participantes/2))` do SQL.
 */
export function limiteAnulacao(participantes: number): number {
  const metade = Math.ceil(participantes / 2);
  return Math.min(3, Math.max(1, metade));
}

/*
 * Informação de denúncias de UMA estatística (um jogador numa partida).
 */
export interface StatReportInfo {
  denuncias: number;    // quantas denúncias essa estatística recebeu
  limite: number;       // quantas bastam para anular (dado o nº de presentes)
  anulada: boolean;     // denúncias >= limite
  denuncieiEu: boolean; // o usuário logado já denunciou essa estatística
}

// Chave do mapa de denúncias: partida + jogador alvo.
export function reportKey(partidaId: string, targetUserId: string): string {
  return `${partidaId}:${targetUserId}`;
}

/*
 * Carrega a situação de denúncias das partidas informadas, por (partida, jogador).
 * O limite usa o nº de participantes da PELADA (attendances do court), igual para
 * todas as partidas dela. Retorna um Map `${partida_id}:${target_user_id}` ->
 * StatReportInfo (jogadores sem denúncia não entram no mapa).
 */
export async function getReportsInfo(
  partidaIds: string[],
  courtId: string,
  meId?: string | null,
): Promise<Map<string, StatReportInfo>> {
  const mapa = new Map<string, StatReportInfo>();
  if (partidaIds.length === 0) return mapa;

  const [{ data: reports }, { count: participantes }] = await Promise.all([
    supabase
      .from('stat_reports')
      .select('partida_id, target_user_id, reporter_user_id')
      .in('partida_id', partidaIds),
    supabase
      .from('attendances')
      .select('user_id', { count: 'exact', head: true })
      .eq('court_id', courtId),
  ]);

  const limite = limiteAnulacao(participantes ?? 0);

  // Agrupa por (partida, alvo): contagem + se o usuário logado votou.
  type Agg = { denuncias: number; denuncieiEu: boolean };
  const agg = new Map<string, Agg>();
  (reports ?? []).forEach((r) => {
    const k = reportKey(r.partida_id, r.target_user_id);
    const cur = agg.get(k) ?? { denuncias: 0, denuncieiEu: false };
    cur.denuncias += 1;
    if (meId && r.reporter_user_id === meId) cur.denuncieiEu = true;
    agg.set(k, cur);
  });

  agg.forEach((cur, k) => {
    mapa.set(k, {
      denuncias: cur.denuncias,
      limite,
      anulada: cur.denuncias > 0 && cur.denuncias >= limite,
      denuncieiEu: cur.denuncieiEu,
    });
  });

  return mapa;
}

/*
 * Registra uma denúncia do usuário logado contra a estatística de outro jogador
 * numa partida. A RLS garante: só participante da pelada, nunca a si mesmo, e só
 * se o alvo realmente informou números nessa partida. Voto único (unique no banco).
 */
export async function reportStat(params: {
  partidaId: string;
  courtId: string;
  targetUserId: string;
  reporterId: string;
}) {
  const { partidaId, courtId, targetUserId, reporterId } = params;
  return supabase.from('stat_reports').insert({
    partida_id: partidaId,
    court_id: courtId,
    target_user_id: targetUserId,
    reporter_user_id: reporterId,
  });
}

/*
 * Retira a própria denúncia (desfaz o voto). A RLS só deixa apagar a própria.
 */
export async function unreportStat(params: {
  partidaId: string;
  targetUserId: string;
  reporterId: string;
}) {
  const { partidaId, targetUserId, reporterId } = params;
  return supabase
    .from('stat_reports')
    .delete()
    .eq('partida_id', partidaId)
    .eq('target_user_id', targetUserId)
    .eq('reporter_user_id', reporterId);
}
