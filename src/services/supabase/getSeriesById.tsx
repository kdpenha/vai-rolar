import { supabase } from '@/integrations/supabase/client';
import { Series } from '@/types/series';
import { Court } from '@/types/court';
import { Nivel } from '@/types/level';

/*
 * Dados da página de detalhes de uma pelada recorrente (por series_id).
 *
 * Retorna, numa só chamada:
 *   - `series`:            o "molde" da série (court_series). Requer a policy de
 *                          SELECT pública em court_series (migration
 *                          20261216_court_series_select_publico.sql) para que a
 *                          página funcione também para quem não é o dono.
 *   - `proxima`:           a PRÓXIMA ocorrência agendada da série (linha em
 *                          `courts` com data_hora no futuro), ou null se não há
 *                          nenhuma à frente (ex.: série pausada / encerrada).
 *   - `confirmadosProxima`: nº de confirmados ("vou jogar") dessa próxima
 *                          ocorrência — usado na aba "Visão geral".
 *
 * Observação: a próxima ocorrência é lida DIRETO de `courts` por series_id, e não
 * das views courts_proximos/courts_rolando (essas colapsam a série a 1 linha e
 * servem aos feeds, não a esta página).
 */
export async function getSeriesById(seriesId: string): Promise<{
  series: Series | null;
  proxima: Court | null;
  confirmadosProxima: number;
}> {
  // 1) Molde da série
  const { data: serieRow } = await supabase
    .from('court_series')
    .select('*')
    .eq('id', seriesId)
    .maybeSingle();

  const series: Series | null = serieRow
    ? { ...serieRow, nivel: serieRow.nivel as Nivel }
    : null;

  // 2) Próxima ocorrência agendada (futura) desta série
  const now = new Date().toISOString();
  const { data: proximaRow } = await supabase
    .from('courts')
    .select('*')
    .eq('series_id', seriesId)
    .eq('status', 'scheduled')
    .gte('data_hora', now)
    .order('data_hora', { ascending: true })
    .limit(1)
    .maybeSingle();

  const proxima: Court | null = proximaRow
    ? ({ ...proximaRow, nivel: proximaRow.nivel as Nivel } as Court)
    : null;

  // 3) Confirmados da próxima ocorrência (contagem via head: true, sem baixar linhas)
  let confirmadosProxima = 0;
  if (proxima) {
    const { count } = await supabase
      .from('attendances')
      .select('*', { count: 'exact', head: true })
      .eq('court_id', proxima.id);
    confirmadosProxima = count ?? 0;
  }

  return { series, proxima, confirmadosProxima };
}
