import { supabase } from '@/integrations/supabase/client';
import { Badge, BadgeInput, BadgeRecipient } from '@/types/badge';

/*
 * Camada de acesso a dados do sistema de BADGES (distintivos por mérito).
 *
 * As permissões (só admin do sistema cria/edita/distribui; leitura pública) são
 * garantidas pela RLS no backend — ver migration 20261221_badges.sql. Aqui ficam
 * apenas as queries.
 */

// -----------------------------------------------------------------------------
// ADMIN DO SISTEMA
// -----------------------------------------------------------------------------

/*
 * Diz se um usuário é ADMIN DO SISTEMA (pode gerenciar badges). A RLS de
 * `system_admins` só deixa cada um ver a PRÓPRIA linha, então isto só funciona
 * para o próprio usuário logado — que é exatamente o uso (esconder/mostrar o
 * painel de admin). Retorna false quando não há usuário.
 */
export async function isSystemAdmin(userId: string | null | undefined): Promise<boolean> {
  if (!userId) return false;
  const { data } = await supabase
    .from('system_admins')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();
  return !!data;
}

// -----------------------------------------------------------------------------
// LEITURA DE BADGES
// -----------------------------------------------------------------------------

/*
 * Badges de UM jogador (para exibir no perfil), já ordenadas por sort_order.
 * Duas queries (ids em user_badges -> catálogo em badges), mesmo padrão dos
 * outros serviços, em vez de embed — mantém os tipos gerados simples.
 */
export async function getUserBadges(userId: string): Promise<Badge[]> {
  const { data: rows, error } = await supabase
    .from('user_badges')
    .select('badge_id')
    .eq('user_id', userId);

  if (error || !rows || rows.length === 0) return [];

  const badgeIds = [...new Set(rows.map((r) => r.badge_id))];
  const { data: badges } = await supabase.from('badges').select('*').in('id', badgeIds);

  return ((badges as Badge[]) ?? []).sort(
    (a, b) => a.sort_order - b.sort_order || a.label.localeCompare(b.label),
  );
}

/*
 * Catálogo completo de badges (tela de admin), ordenado por sort_order.
 */
export async function listBadges(): Promise<Badge[]> {
  const { data, error } = await supabase
    .from('badges')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  if (error || !data) return [];
  return data as Badge[];
}

// -----------------------------------------------------------------------------
// CRUD DE BADGES (só admin — a RLS barra os demais)
// -----------------------------------------------------------------------------

/*
 * Cria uma badge no catálogo. `createdBy` é o admin logado (auditoria). Devolve a
 * badge criada ou propaga o erro do Supabase (ex.: slug duplicado).
 */
export async function createBadge(input: BadgeInput, createdBy: string) {
  return supabase
    .from('badges')
    .insert({ ...input, created_by: createdBy })
    .select('*')
    .single();
}

/*
 * Atualiza os campos editáveis de uma badge (rótulo, ícone, cores, brilho…).
 */
export async function updateBadge(id: string, input: BadgeInput) {
  return supabase.from('badges').update(input).eq('id', id);
}

/*
 * Exclui uma badge do catálogo. O ON DELETE CASCADE em user_badges remove de
 * todos os jogadores que a tinham.
 */
export async function deleteBadge(id: string) {
  return supabase.from('badges').delete().eq('id', id);
}

// -----------------------------------------------------------------------------
// CONCEDER / REMOVER BADGES DE JOGADORES
// -----------------------------------------------------------------------------

/*
 * Lista os jogadores que têm uma badge, enriquecidos com nome/foto (para a tela
 * de admin gerenciar quem a possui). Busca os perfis à parte e junta por id,
 * mesmo padrão dos outros serviços (user_badges.user_id referencia auth.users).
 */
export async function getBadgeRecipients(badgeId: string): Promise<BadgeRecipient[]> {
  const { data: rows, error } = await supabase
    .from('user_badges')
    .select('user_id')
    .eq('badge_id', badgeId)
    .order('created_at', { ascending: true });

  if (error || !rows || rows.length === 0) return [];

  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, nome, photo_url')
    .in('id', userIds);

  const perfilPorId = new Map((profiles ?? []).map((p) => [p.id, p]));

  return userIds.map((uid) => {
    const p = perfilPorId.get(uid);
    return { userId: uid, nome: p?.nome ?? null, photoUrl: p?.photo_url ?? null };
  });
}

/*
 * Concede uma badge a um jogador. `awardedBy` é o admin logado (a RLS exige que
 * seja admin do sistema e que awarded_by seja ele mesmo). Se o jogador já tiver a
 * badge, o índice único faz o insert falhar — tratado como "já tem" no chamador.
 */
export async function assignBadge(badgeId: string, userId: string, awardedBy: string) {
  return supabase
    .from('user_badges')
    .insert({ badge_id: badgeId, user_id: userId, awarded_by: awardedBy });
}

/*
 * Remove uma badge de um jogador (por badge + usuário). A RLS garante que só um
 * admin do sistema consegue.
 */
export async function unassignBadge(badgeId: string, userId: string) {
  return supabase
    .from('user_badges')
    .delete()
    .eq('badge_id', badgeId)
    .eq('user_id', userId);
}
