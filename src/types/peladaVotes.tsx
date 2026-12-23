/*
 * Votos de "fominha" e "joga sujo" de uma pelada (tabela pelada_votes).
 * Prêmios negativos: no fim do basquete, quem participou vota em outro jogador.
 * O nº de votos recebidos em cada categoria vira uma PERDA percentual na corrida
 * de MVP da pelada (ver src/services/supabase/peladaVotes.tsx → penalidadeVotos e
 * agregarPelada em partidas.tsx).
 */

// Categorias de voto (prêmios negativos).
export type CategoriaVoto = 'fominha' | 'joga_sujo';

// Rótulos legíveis das categorias (PT-BR), para a UI.
export const ROTULO_CATEGORIA: Record<CategoriaVoto, string> = {
  fominha: 'Fominha',
  joga_sujo: 'Joga sujo',
};

/*
 * Situação dos votos de UM jogador numa categoria (numa pelada):
 *  - votos: quantos votos recebeu nessa categoria;
 *  - voteiEu: se o usuário logado já votou nesse jogador nessa categoria.
 */
export interface VotoCategoriaInfo {
  votos: number;
  voteiEu: boolean;
}

/*
 * Penalidade (perda percentual de MVP) de um jogador: a soma das penalidades das
 * duas categorias. `fominha`/`jogaSujo` são as frações individuais (0, .03, .05,
 * .07); `total` é a soma (perda aplicada ao score do MVP).
 */
export interface PenalidadeMvp {
  fominha: number;
  jogaSujo: number;
  total: number;
}
