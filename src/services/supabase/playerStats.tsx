import { supabase } from '@/integrations/supabase/client';
import { PlayerStat, PlayerStatComJogador } from '@/types/playerStats';

/*
 * Camada de acesso a dados das estatísticas por jogador/edição (player_stats).
 */

/*
 * Carrega todas as estatísticas de uma série, agrupadas por edição (court_id),
 * já com o perfil (nome/foto) de cada jogador. Dentro de cada edição, ordena por
 * pontos (desc) para facilitar a leitura do "melhor" — base do ranking futuro.
 *
 * Retorna um Map court_id -> lista de estatísticas daquela edição.
 */
export async function getStatsBySeries(seriesId: string): Promise<Map<string, PlayerStatComJogador[]>> {
  const { data: stats } = await supabase
    .from('player_stats')
    .select('*')
    .eq('series_id', seriesId);

  if (!stats || stats.length === 0) return new Map();

  // Perfis dos jogadores (sem FK direta; junta por id, padrão do projeto).
  const userIds = [...new Set(stats.map((s) => s.user_id))];
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, nome, photo_url')
    .in('id', userIds);

  const perfilPorId = new Map(
    (profiles ?? []).map((p) => [p.id, { nome: p.nome, photo_url: p.photo_url }]),
  );

  const porCourt = new Map<string, PlayerStatComJogador[]>();
  stats.forEach((s) => {
    const perfil = perfilPorId.get(s.user_id);
    const item: PlayerStatComJogador = {
      ...(s as PlayerStat),
      jogadorNome: perfil?.nome ?? null,
      jogadorFoto: perfil?.photo_url ?? null,
    };
    const lista = porCourt.get(s.court_id) ?? [];
    lista.push(item);
    porCourt.set(s.court_id, lista);
  });

  // Ordena cada edição: válidas primeiro, anuladas por último; dentro de cada
  // grupo, por pontos desc (nulls por último).
  porCourt.forEach((lista) => {
    lista.sort((a, b) => {
      if (a.anulada !== b.anulada) return a.anulada ? 1 : -1;
      return (b.pontos ?? -1) - (a.pontos ?? -1);
    });
  });

  return porCourt;
}

/*
 * Carrega as estatísticas de UMA pelada (um court_id), já enriquecidas com o
 * perfil (nome/foto) de cada jogador e ordenadas (válidas primeiro, depois por
 * pontos desc). Serve tanto para pelada avulsa quanto para uma edição de série —
 * é a versão "por jogo" do getStatsBySeries, usada na página /jogo/:id
 * (componente CourtStats).
 */
export async function getStatsByCourt(courtId: string): Promise<PlayerStatComJogador[]> {
  const { data: stats } = await supabase
    .from('player_stats')
    .select('*')
    .eq('court_id', courtId);

  if (!stats || stats.length === 0) return [];

  const userIds = [...new Set(stats.map((s) => s.user_id))];
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, nome, photo_url')
    .in('id', userIds);

  const perfilPorId = new Map(
    (profiles ?? []).map((p) => [p.id, { nome: p.nome, photo_url: p.photo_url }]),
  );

  const lista: PlayerStatComJogador[] = stats.map((s) => {
    const perfil = perfilPorId.get(s.user_id);
    return {
      ...(s as PlayerStat),
      jogadorNome: perfil?.nome ?? null,
      jogadorFoto: perfil?.photo_url ?? null,
    };
  });

  // Válidas primeiro, anuladas por último; dentro de cada grupo, pontos desc.
  lista.sort((a, b) => {
    if (a.anulada !== b.anulada) return a.anulada ? 1 : -1;
    return (b.pontos ?? -1) - (a.pontos ?? -1);
  });

  return lista;
}

/*
 * Em quais das edições informadas o usuário participou (tem attendance).
 * Usado para liberar o botão "informar meus números" só onde ele jogou.
 */
export async function getMyParticipation(courtIds: string[], userId: string): Promise<Set<string>> {
  if (courtIds.length === 0) return new Set();
  const { data } = await supabase
    .from('attendances')
    .select('court_id')
    .eq('user_id', userId)
    .in('court_id', courtIds);
  return new Set((data ?? []).map((a) => a.court_id));
}

/*
 * Cria/atualiza a estatística do PRÓPRIO jogador numa edição (upsert por
 * court_id+user_id). A RLS garante que só o dono da estatística grava e que ele
 * participou da edição.
 */
export async function upsertMyStats(params: {
  seriesId: string | null; // null em pelada avulsa (sem série)
  courtId: string;
  userId: string;
  pontos?: number | null;
  assistencias?: number | null;
  bolasTres?: number | null;
  rebotes?: number | null;
}) {
  const {
    seriesId, courtId, userId,
    pontos = null, assistencias = null, bolasTres = null, rebotes = null,
  } = params;

  return supabase
    .from('player_stats')
    .upsert(
      {
        series_id: seriesId,
        court_id: courtId,
        user_id: userId,
        pontos,
        assistencias,
        bolas_tres: bolasTres,
        rebotes,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'court_id,user_id' },
    );
}

/*
 * Remove a estatística do próprio jogador numa edição.
 */
export async function deleteMyStats(courtId: string, userId: string) {
  return supabase
    .from('player_stats')
    .delete()
    .eq('court_id', courtId)
    .eq('user_id', userId);
}
