/*
 * Feedback de uma pelada recorrente (tabela feedbacks).
 * Comentário obrigatório + nota opcional (1 a 5). Ancorado na série; `court_id`
 * é opcional e aponta a edição específica em que o feedback foi dado.
 */
export interface Feedback {
  id: string;
  series_id: string;
  court_id: string | null;
  user_id: string;
  nota: number | null;   // 1..5 ou null (sem avaliação)
  comentario: string;
  created_at: string;
}

/*
 * Feedback já enriquecido com os dados do autor (nome/foto do profile),
 * para exibição na lista. `autorNome` pode ser null se o perfil não for achado.
 */
export interface FeedbackComAutor extends Feedback {
  autorNome: string | null;
  autorFoto: string | null;
}
