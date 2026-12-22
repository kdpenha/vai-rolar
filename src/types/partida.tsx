/*
 * Uma PARTIDA (jogo até `ponto_alvo` pontos) dentro de uma pelada (court).
 * A pelada tem N partidas; a estatística de cada jogador é lançada por partida
 * (ver PartidaStat). Tabela `partidas` (migration 20261222_estatisticas_partidas.sql).
 */
export interface Partida {
  id: string;
  court_id: string;
  series_id: string | null; // null em pelada avulsa
  numero: number; // ordem na pelada (Partida 1, 2, 3…)
  ponto_alvo: number; // teto de pontos por lado (default 16, configurável — D2)
  status: 'em_andamento' | 'encerrada';
  created_by: string;
  created_at: string;
}
