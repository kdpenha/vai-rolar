import { supabase } from '@/integrations/supabase/client';
import { getMyAdminSeriesIds } from './seriesAdmins';

/*
 * Busca as séries recorrentes que o usuário GERENCIA: as que ele criou (dono)
 * MAIS as que ele administra como co-admin.
 *
 * Importante: o SELECT de court_series é PÚBLICO (ver migration
 * 20261216_court_series_select_publico.sql — necessário para a página pública do
 * recorrente). Por isso o escopo de "Minhas Recorrentes" NÃO pode depender da
 * RLS; ele é feito aqui explicitamente por `criado_por` + ids administrados.
 */
export async function getSeries(userId: string) {
  // Séries em que sou co-admin (pode ser lista vazia).
  const adminIds = await getMyAdminSeriesIds(userId);

  let query = supabase.from('court_series').select('*');

  if (adminIds.length > 0) {
    // Dono OU uma das séries que administro.
    query = query.or(`criado_por.eq.${userId},id.in.(${adminIds.join(',')})`);
  } else {
    query = query.eq('criado_por', userId);
  }

  return query.order('created_at', { ascending: false });
}
