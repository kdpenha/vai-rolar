import { supabase } from '@/integrations/supabase/client';

/*
 * Busca as séries recorrentes do usuário logado.
 * A RLS da tabela court_series já restringe o retorno às séries do próprio
 * usuário (criado_por = auth.uid()), então não é preciso filtrar aqui.
 */
export async function getSeries() {
  return supabase
    .from('court_series')
    .select('*')
    .order('created_at', { ascending: false });
}
