import { supabase } from '@/integrations/supabase/client';
import { Court } from '@/types/court';
import { Attendance } from '@/types/attendance';
import { Nivel } from '@/types/level';
import { getAttendancesWithProfiles } from './getAttendancesWithProfiles';

/*
 * Dados da página pública de um jogo (deep link): /jogo/:courtId.
 *
 * Retorna, numa só chamada:
 *   - `court`:        a linha de `courts` (ou null se o id não existe / não é
 *                     legível). O SELECT de `courts` já é público no app (os
 *                     feeds são públicos), então funciona para visitante anônimo.
 *   - `attendances`:  os confirmados DESTE jogo (filtrados por court_id — ao
 *                     contrário de getCourts, que baixa todas as presenças),
 *                     já enriquecidos com nome/posição/foto do perfil para o
 *                     AttendeesDialog e a contagem.
 *
 * Observação: lê direto de `courts` (e não das views courts_proximos/
 * courts_rolando, que colapsam séries) porque aqui queremos exatamente o jogo
 * daquele id — inclusive uma ocorrência específica de uma série recorrente.
 */
export async function getCourtById(courtId: string): Promise<{
  court: Court | null;
  attendances: Attendance[];
}> {
  // 1) O jogo em si
  const { data: courtRow } = await supabase
    .from('courts')
    .select('*')
    .eq('id', courtId)
    .maybeSingle();

  if (!courtRow) {
    return { court: null, attendances: [] };
  }

  const court: Court = { ...courtRow, nivel: courtRow.nivel as Nivel } as Court;

  // 2) Presenças só deste jogo (court_id), depois enriquecidas com o perfil
  const { data: presencas } = await supabase
    .from('attendances')
    .select('court_id, user_id')
    .eq('court_id', courtId);

  const userIds = (presencas ?? []).map((p) => p.user_id);
  const perfis = userIds.length ? await getAttendancesWithProfiles(userIds) : new Map();

  const attendances: Attendance[] = (presencas ?? []).map((p) => {
    const perfil = perfis.get(p.user_id);
    return {
      court_id: p.court_id,
      user_id: p.user_id,
      nome: perfil?.nome ?? null,
      position: perfil?.position ?? null,
      photo_url: perfil?.photo_url ?? null,
    };
  });

  return { court, attendances };
}
