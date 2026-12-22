import { supabase } from '@/integrations/supabase/client';
import { CourtComment, CourtCommentComAutor } from '@/types/courtComment';

/*
 * Camada de acesso a dados do CHAT por jogo (comentários para combinar
 * detalhes). Queries concentradas aqui, como no resto do projeto.
 *
 * Quem pode comentar (qualquer autenticado) e quem pode apagar (o autor ou o
 * dono do jogo) é garantido pela RLS no backend (ver migration
 * 20261217_comentarios_jogo.sql); a UI apenas espelha a regra.
 *
 * NOTA: o chat NÃO dispara mais e-mail. O aviso por e-mail a cada comentário foi
 * removido (ver migration 20261221_remover_emails_eventos.sql) — o app só manda
 * e-mail para confirmação de conta e recuperação de senha. O insert do
 * comentário é tudo o que acontece aqui.
 */

/*
 * Lista os comentários de um jogo em ordem cronológica (mais antigos primeiro,
 * como um chat), já enriquecidos com nome e foto do autor. Como
 * court_comments.author_id referencia auth.users (não profiles), buscamos os
 * perfis à parte e juntamos por id — mesmo padrão de getProfileComments.
 */
export async function getCourtComments(courtId: string): Promise<CourtCommentComAutor[]> {
  const { data: comments, error } = await supabase
    .from('court_comments')
    .select('*')
    .eq('court_id', courtId)
    .order('created_at', { ascending: true });

  if (error || !comments || comments.length === 0) return [];

  const autorIds = [...new Set(comments.map((c) => c.author_id))];
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, nome, photo_url')
    .in('id', autorIds);

  const perfilPorId = new Map(
    (profiles ?? []).map((p) => [p.id, { nome: p.nome, photo_url: p.photo_url }]),
  );

  return comments.map((c) => {
    const perfil = perfilPorId.get(c.author_id);
    return {
      ...(c as CourtComment),
      autorNome: perfil?.nome ?? null,
      autorFoto: perfil?.photo_url ?? null,
    };
  });
}

/*
 * Posta um comentário no jogo `courtId`. O author_id é sempre o usuário logado
 * (a RLS exige author_id = auth.uid()).
 */
export async function addCourtComment(params: {
  courtId: string;
  authorId: string;
  comentario: string;
}) {
  const { courtId, authorId, comentario } = params;
  return supabase.from('court_comments').insert({
    court_id: courtId,
    author_id: authorId,
    comentario: comentario.trim(),
  });
}

/*
 * Apaga um comentário pelo id. A RLS garante que só o autor do comentário ou o
 * dono do jogo conseguem (moderação do próprio fio).
 */
export async function deleteCourtComment(id: string) {
  return supabase.from('court_comments').delete().eq('id', id);
}
