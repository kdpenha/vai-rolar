/*
 * Tipos do chat / comentários por JOGO (combinar detalhes).
 * Ver helpful/funcionalidades.md e a migration 20261217_comentarios_jogo.sql.
 */

// Linha crua da tabela `court_comments`.
export interface CourtComment {
  id: string;
  court_id: string;  // de qual jogo é o comentário
  author_id: string; // quem escreveu
  comentario: string;
  created_at: string;
}

// Comentário já enriquecido com o nome e a foto do AUTOR (para a listagem).
export interface CourtCommentComAutor extends CourtComment {
  autorNome: string | null;
  autorFoto: string | null;
}
