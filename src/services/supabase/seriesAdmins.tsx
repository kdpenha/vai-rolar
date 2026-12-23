import { supabase } from '@/integrations/supabase/client';
import { SeriesAdmin, SeriesAdminComPerfil } from '@/types/seriesAdmin';

/*
 * Camada de acesso a dados dos CO-ADMINISTRADORES de peladas recorrentes.
 *
 * Regras garantidas pela RLS no backend (só amigos viram admin; admin não exclui
 * a série):
 *   - ADICIONAR co-admin: qualquer GERENTE (dono OU co-admin) pode, adicionando
 *     um amigo seu — ver migration 20261223_series_admins_gerente_adiciona.sql
 *     (antes era só o dono: 20261216_series_admins.sql).
 *   - REMOVER co-admin: o DONO (tira qualquer um) ou o próprio admin (sair).
 * Aqui ficam só as queries.
 */

/*
 * Lista os co-admins de uma série, enriquecidos com nome/foto/posição. Como
 * court_series_admins.user_id referencia auth.users (não profiles), buscamos os
 * perfis à parte e juntamos por id (mesmo padrão dos outros serviços).
 */
export async function getSeriesAdmins(seriesId: string): Promise<SeriesAdminComPerfil[]> {
  const { data: admins, error } = await supabase
    .from('court_series_admins')
    .select('*')
    .eq('series_id', seriesId)
    .order('created_at', { ascending: true });

  if (error || !admins || admins.length === 0) return [];

  const userIds = [...new Set(admins.map((a) => a.user_id))];
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, nome, position, photo_url')
    .in('id', userIds);

  const perfilPorId = new Map((profiles ?? []).map((p) => [p.id, p]));

  return (admins as SeriesAdmin[]).map((a) => {
    const p = perfilPorId.get(a.user_id);
    return {
      id: a.id,
      userId: a.user_id,
      nome: p?.nome ?? null,
      position: p?.position ?? null,
      photoUrl: p?.photo_url ?? null,
    };
  });
}

/*
 * Retorna só os user_ids que já são admin de uma série (consulta leve, usada
 * para filtrar da lista de amigos quem já é admin).
 */
export async function getSeriesAdminIds(seriesId: string): Promise<string[]> {
  const { data } = await supabase
    .from('court_series_admins')
    .select('user_id')
    .eq('series_id', seriesId);
  return (data ?? []).map((a) => a.user_id);
}

/*
 * Retorna os series_id em que o usuário é CO-ADMIN (não dono). Usado pelo
 * getSeries para incluir, em "Minhas Recorrentes", as séries que ele administra.
 */
export async function getMyAdminSeriesIds(userId: string): Promise<string[]> {
  const { data } = await supabase
    .from('court_series_admins')
    .select('series_id')
    .eq('user_id', userId);
  return (data ?? []).map((a) => a.series_id);
}

/*
 * Adiciona um amigo como co-admin da série. `addedBy` é quem está adicionando (o
 * usuário logado). A RLS exige que ele seja GERENTE da série (dono ou co-admin) e
 * que `userId` seja um amigo aceito dele. Se a RLS barrar, retorna erro.
 */
export async function addSeriesAdmin(seriesId: string, userId: string, addedBy: string) {
  return supabase
    .from('court_series_admins')
    .insert({ series_id: seriesId, user_id: userId, added_by: addedBy });
}

/*
 * Remove um co-admin da série (por série + usuário). A RLS garante que só o DONO
 * (tira qualquer um) ou o PRÓPRIO admin (saindo) consegue — adicionar é de
 * qualquer gerente, mas remover segue restrito ao dono / ao próprio.
 */
export async function removeSeriesAdmin(seriesId: string, userId: string) {
  return supabase
    .from('court_series_admins')
    .delete()
    .eq('series_id', seriesId)
    .eq('user_id', userId);
}
