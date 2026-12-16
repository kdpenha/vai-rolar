import { supabase } from '@/integrations/supabase/client';

/*
 * Camada de acesso a dados das DENÚNCIAS de estatística (stat_reports).
 *
 * Contexto: as estatísticas de cada edição são auto-reportadas pelo próprio
 * jogador (player_stats). Para coibir números falsos, quem PARTICIPOU da edição
 * pode denunciar os números de outro jogador. Quando as denúncias atingem o
 * limite, a estatística é ANULADA (a flag player_stats.anulada é mantida por
 * trigger no banco; aqui calculamos a mesma regra para exibir contagem/limite).
 *
 * REGRA (idêntica à do banco, ver 20261216_stat_reports.sql):
 *   anulada ⇔ denúncias >= least(3, ceil(participantes / 2))
 *   (3 denúncias OU metade — >= 50% — dos presentes, o que vier primeiro).
 */

/*
 * Mínimo de denúncias para anular uma estatística, dado o nº de participantes
 * da edição. Espelha `least(3, ceil(participantes/2))` do SQL.
 */
export function limiteAnulacao(participantes: number): number {
  const metade = Math.ceil(participantes / 2);
  return Math.min(3, Math.max(1, metade));
}

/*
 * Informação de denúncias de UMA estatística (um jogador numa edição).
 */
export interface StatReportInfo {
  denuncias: number;    // quantas denúncias essa estatística recebeu
  limite: number;       // quantas bastam para anular (dado o nº de presentes)
  anulada: boolean;     // denúncias >= limite
  denuncieiEu: boolean; // o usuário logado já denunciou essa estatística
}

// Chave do mapa de denúncias: edição + jogador alvo.
export function reportKey(courtId: string, targetUserId: string): string {
  return `${courtId}:${targetUserId}`;
}

/*
 * Carrega a situação de denúncias das edições informadas, por (edição, jogador).
 * Faz duas consultas enxutas (limitadas aos court_ids da página):
 *   - stat_reports: todas as denúncias dessas edições.
 *   - attendances:  presenças (para o limite por metade dos participantes).
 *
 * Retorna um Map `${court_id}:${target_user_id}` -> StatReportInfo. Jogadores
 * sem nenhuma denúncia não entram no mapa (o chamador trata ausência como zero).
 */
export async function getReportsInfo(
  courtIds: string[],
  meId?: string | null,
): Promise<Map<string, StatReportInfo>> {
  const mapa = new Map<string, StatReportInfo>();
  if (courtIds.length === 0) return mapa;

  const [{ data: reports }, { data: atts }] = await Promise.all([
    supabase
      .from('stat_reports')
      .select('court_id, target_user_id, reporter_user_id')
      .in('court_id', courtIds),
    supabase.from('attendances').select('court_id').in('court_id', courtIds),
  ]);

  // Nº de participantes por edição (base do limite por metade).
  const participantesPorCourt = new Map<string, number>();
  (atts ?? []).forEach((a) => {
    participantesPorCourt.set(a.court_id, (participantesPorCourt.get(a.court_id) ?? 0) + 1);
  });

  // Agrupa denúncias por (edição, alvo): contagem + se o usuário logado votou.
  type Agg = { denuncias: number; denuncieiEu: boolean };
  const agg = new Map<string, Agg>();
  (reports ?? []).forEach((r) => {
    const k = reportKey(r.court_id, r.target_user_id);
    const cur = agg.get(k) ?? { denuncias: 0, denuncieiEu: false };
    cur.denuncias += 1;
    if (meId && r.reporter_user_id === meId) cur.denuncieiEu = true;
    agg.set(k, cur);
  });

  agg.forEach((cur, k) => {
    const courtId = k.slice(0, k.indexOf(':'));
    const limite = limiteAnulacao(participantesPorCourt.get(courtId) ?? 0);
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
 * numa edição. A RLS garante: só participante da edição, nunca a si mesmo, e só
 * se o alvo realmente informou estatística ali. Voto único (unique no banco).
 */
export async function reportStat(params: {
  courtId: string;
  targetUserId: string;
  reporterId: string;
}) {
  const { courtId, targetUserId, reporterId } = params;
  return supabase.from('stat_reports').insert({
    court_id: courtId,
    target_user_id: targetUserId,
    reporter_user_id: reporterId,
  });
}

/*
 * Retira a própria denúncia (desfaz o voto). A RLS só deixa apagar a denúncia
 * feita pelo próprio usuário.
 */
export async function unreportStat(params: {
  courtId: string;
  targetUserId: string;
  reporterId: string;
}) {
  const { courtId, targetUserId, reporterId } = params;
  return supabase
    .from('stat_reports')
    .delete()
    .eq('court_id', courtId)
    .eq('target_user_id', targetUserId)
    .eq('reporter_user_id', reporterId);
}
