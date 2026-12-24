import { supabase } from '@/integrations/supabase/client';
import { limiteAnulacao } from '@/services/supabase/statReports';

/*
 * Camada de acesso a dados das DENÚNCIAS DA PELADA INTEIRA (pelada_stat_reports —
 * migration 20261224_denuncia_pelada.sql).
 *
 * Diferença para statReports.tsx (que é POR PARTIDA):
 *   - A denúncia aqui é da ESTATÍSTICA do jogador na PELADA INTEIRA. Ao atingir o
 *     limite, o banco anula TODAS as partidas daquele jogador na pelada de uma vez
 *     ("invalida completamente a estatística daquele usuário naquela pelada").
 *   - Só fica disponível DEPOIS que a pelada encerra (a RLS valida pelada_ja_encerrou).
 *
 * REGRA DE LIMITE (idêntica à por partida e à do banco):
 *   anulada ⇔ denúncias >= least(3, ceil(participantes_da_pelada / 2))
 *   (3 denúncias OU metade — >= 50% — dos presentes, o que vier primeiro).
 *   Reusa `limiteAnulacao` de statReports.tsx para não duplicar a regra.
 */

/*
 * Informação de denúncias DA PELADA de UM jogador.
 */
export interface PeladaReportInfo {
  denuncias: number;    // quantas denúncias da pelada esse jogador recebeu
  limite: number;       // quantas bastam para anular (dado o nº de presentes)
  anulada: boolean;     // denúncias >= limite (estatística da pelada invalidada)
  denuncieiEu: boolean; // o usuário logado já denunciou esse jogador
}

/*
 * Carrega a situação das denúncias DA PELADA, por jogador alvo. Retorna um Map
 * `target_user_id` -> PeladaReportInfo (jogadores sem denúncia não entram no mapa).
 * O limite usa o nº de participantes da pelada (attendances do court).
 */
export async function getPeladaReportsInfo(
  courtId: string,
  meId?: string | null,
): Promise<Map<string, PeladaReportInfo>> {
  const mapa = new Map<string, PeladaReportInfo>();

  const [{ data: reports }, { count: participantes }] = await Promise.all([
    supabase
      .from('pelada_stat_reports')
      .select('target_user_id, reporter_user_id')
      .eq('court_id', courtId),
    supabase
      .from('attendances')
      .select('user_id', { count: 'exact', head: true })
      .eq('court_id', courtId),
  ]);

  const limite = limiteAnulacao(participantes ?? 0);

  // Agrupa por alvo: contagem + se o usuário logado já votou.
  type Agg = { denuncias: number; denuncieiEu: boolean };
  const agg = new Map<string, Agg>();
  (reports ?? []).forEach((r) => {
    const cur = agg.get(r.target_user_id) ?? { denuncias: 0, denuncieiEu: false };
    cur.denuncias += 1;
    if (meId && r.reporter_user_id === meId) cur.denuncieiEu = true;
    agg.set(r.target_user_id, cur);
  });

  agg.forEach((cur, target) => {
    mapa.set(target, {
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
 * na pelada inteira. A RLS garante: só participante, nunca a si mesmo, SÓ depois
 * que a pelada encerrou e só se o alvo informou números em alguma partida dela.
 * Voto único por (court, alvo, denunciante).
 */
export async function reportPeladaStat(params: {
  courtId: string;
  targetUserId: string;
  reporterId: string;
}) {
  const { courtId, targetUserId, reporterId } = params;
  return supabase.from('pelada_stat_reports').insert({
    court_id: courtId,
    target_user_id: targetUserId,
    reporter_user_id: reporterId,
  });
}

/*
 * Retira a própria denúncia da pelada (desfaz o voto). A RLS só deixa apagar a
 * própria. Ao cair abaixo do limite, o trigger reverte `anulada` das partidas do
 * jogador para a regra por partida.
 */
export async function unreportPeladaStat(params: {
  courtId: string;
  targetUserId: string;
  reporterId: string;
}) {
  const { courtId, targetUserId, reporterId } = params;
  return supabase
    .from('pelada_stat_reports')
    .delete()
    .eq('court_id', courtId)
    .eq('target_user_id', targetUserId)
    .eq('reporter_user_id', reporterId);
}
