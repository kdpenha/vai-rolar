import { supabase } from '@/integrations/supabase/client';
import { Court } from '@/types/court';
import { Nivel } from '@/types/level';

/*
 * Uma "edição" é uma ocorrência (linha em `courts`) da série recorrente,
 * enriquecida com o nº de confirmados daquela semana — base do histórico leve
 * exibido na página do recorrente.
 */
export interface SeriesEdition extends Court {
  confirmados: number;
}

/*
 * Lista TODAS as edições de uma série (passadas e futuras), da mais recente para
 * a mais antiga, já com a contagem de confirmados de cada uma.
 *
 * Importante: consulta `courts` DIRETO por series_id (as views
 * courts_proximos/courts_rolando colapsam a série a 1 ocorrência e servem só aos
 * feeds, não ao histórico).
 */
export async function getSeriesEditions(seriesId: string): Promise<SeriesEdition[]> {
  // 1) Todas as ocorrências da série, mais novas primeiro
  const { data: courts } = await supabase
    .from('courts')
    .select('*')
    .eq('series_id', seriesId)
    .order('data_hora', { ascending: false });

  if (!courts || courts.length === 0) return [];

  // 2) Confirmados de cada ocorrência, numa única consulta (filtrando pelos ids da página)
  const ids = courts.map((c) => c.id);
  const { data: atts } = await supabase
    .from('attendances')
    .select('court_id')
    .in('court_id', ids);

  // Agrupa a contagem por court_id
  const counts = new Map<string, number>();
  (atts ?? []).forEach((a) => {
    counts.set(a.court_id, (counts.get(a.court_id) ?? 0) + 1);
  });

  // 3) Monta as edições tipadas (nivel como enum do domínio) com a contagem
  return courts.map((c) => ({
    ...(c as unknown as Court),
    nivel: c.nivel as Nivel,
    confirmados: counts.get(c.id) ?? 0,
  }));
}
