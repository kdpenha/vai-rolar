import { supabase } from '@/integrations/supabase/client';
import { ProfileComment, ProfileCommentComAutor } from '@/types/profileComment';

/*
 * Camada de acesso a dados do MURAL de comentários do perfil (recados estilo
 * Steam). Queries concentradas aqui, como no resto do projeto.
 *
 * Quem pode postar (só amigos ou o próprio dono) é garantido pela RLS no backend
 * (ver migration 20261216_comentarios_perfil.sql); a UI apenas espelha essa regra
 * para mostrar/ocultar o campo de escrever.
 */

/*
 * Lista os recados do mural de um perfil (mais novos primeiro), já enriquecidos
 * com nome e foto do autor. Como profile_comments.author_id referencia
 * auth.users (não profiles), buscamos os perfis à parte e juntamos por id —
 * mesmo padrão de getFeedbacksBySeries.
 */
export async function getProfileComments(profileId: string): Promise<ProfileCommentComAutor[]> {
  const { data: comments, error } = await supabase
    .from('profile_comments')
    .select('*')
    .eq('profile_id', profileId)
    .order('created_at', { ascending: false });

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
      ...(c as ProfileComment),
      autorNome: perfil?.nome ?? null,
      autorFoto: perfil?.photo_url ?? null,
    };
  });
}

/*
 * Posta um recado no mural de `profileId`. O author_id é sempre o usuário logado
 * (a RLS exige author_id = auth.uid() E amizade aceita com o dono, ou o próprio
 * mural). Se a RLS barrar (ex.: não são amigos), o insert retorna erro.
 */
export async function addProfileComment(params: {
  profileId: string;
  authorId: string;
  comentario: string;
}) {
  const { profileId, authorId, comentario } = params;
  return supabase.from('profile_comments').insert({
    profile_id: profileId,
    author_id: authorId,
    comentario: comentario.trim(),
  });
}

/*
 * Apaga um recado pelo id. A RLS garante que só o autor do recado ou o dono do
 * mural conseguem (moderação do próprio mural).
 */
export async function deleteProfileComment(id: string) {
  return supabase.from('profile_comments').delete().eq('id', id);
}
