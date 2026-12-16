/*
 * Tipos do mural de comentários do perfil (recados estilo Steam).
 * Ver helpful/funcionalidades.md e a migration 20261216_comentarios_perfil.sql.
 */

// Linha crua da tabela `profile_comments`.
export interface ProfileComment {
  id: string;
  profile_id: string; // dono do mural
  author_id: string;  // quem escreveu
  comentario: string;
  created_at: string;
}

// Comentário já enriquecido com o nome e a foto do AUTOR (para a listagem).
export interface ProfileCommentComAutor extends ProfileComment {
  autorNome: string | null;
  autorFoto: string | null;
}
