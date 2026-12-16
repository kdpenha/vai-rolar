import { supabase } from '@/integrations/supabase/client';
import { Feedback, FeedbackComAutor } from '@/types/feedback';

/*
 * Camada de acesso a dados dos feedbacks de peladas recorrentes.
 * Segue o padrão do projeto: queries ficam aqui, não espalhadas nos componentes.
 */

/*
 * Lista os feedbacks de uma série (mais recentes primeiro), já enriquecidos com
 * nome e foto do autor. Como não há FK direta feedbacks→profiles (feedbacks.user_id
 * referencia auth.users), buscamos os profiles em separado e juntamos por id —
 * mesmo padrão de getAttendancesWithProfiles.
 */
export async function getFeedbacksBySeries(seriesId: string): Promise<FeedbackComAutor[]> {
  const { data: feedbacks, error } = await supabase
    .from('feedbacks')
    .select('*')
    .eq('series_id', seriesId)
    .order('created_at', { ascending: false });

  if (error || !feedbacks || feedbacks.length === 0) return [];

  // Busca os perfis dos autores numa única consulta
  const userIds = [...new Set(feedbacks.map((f) => f.user_id))];
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, nome, photo_url')
    .in('id', userIds);

  const perfilPorId = new Map(
    (profiles ?? []).map((p) => [p.id, { nome: p.nome, photo_url: p.photo_url }]),
  );

  return feedbacks.map((f) => {
    const perfil = perfilPorId.get(f.user_id);
    return {
      ...(f as Feedback),
      autorNome: perfil?.nome ?? null,
      autorFoto: perfil?.photo_url ?? null,
    };
  });
}

/*
 * Cria um feedback. O user_id é sempre o do usuário logado (a RLS exige
 * user_id = auth.uid()). `nota` é opcional (null = sem avaliação) e `courtId`
 * opcional aponta a edição específica.
 */
export async function addFeedback(params: {
  seriesId: string;
  userId: string;
  comentario: string;
  nota?: number | null;
  courtId?: string | null;
}) {
  const { seriesId, userId, comentario, nota = null, courtId = null } = params;

  return supabase.from('feedbacks').insert({
    series_id: seriesId,
    user_id: userId,
    comentario: comentario.trim(),
    nota,
    court_id: courtId,
  });
}

/*
 * Exclui um feedback. A RLS garante que só o autor consegue apagar o próprio.
 */
export async function deleteFeedback(id: string) {
  return supabase.from('feedbacks').delete().eq('id', id);
}
