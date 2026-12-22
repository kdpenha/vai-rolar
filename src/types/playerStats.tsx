/*
 * Estatística auto-reportada por um jogador numa edição de pelada recorrente
 * (tabela player_stats). Uma linha por (court_id, user_id). Os números são
 * informados pelo próprio jogador que participou da edição.
 */
export interface PlayerStat {
  id: string;
  series_id: string | null; // null em pelada avulsa (sem série)
  court_id: string;
  user_id: string;
  pontos: number | null;
  assistencias: number | null;
  bolas_tres: number | null;
  rebotes: number | null;
  roubos: number | null; // roubos de bola (steals)
  tocos: number | null;  // tocos/bloqueios (blocks)
  // true quando a estatística foi anulada por denúncias (ver stat_reports).
  // Linhas anuladas são excluídas de rankings/MVP e marcadas na UI.
  anulada: boolean;
  created_at: string;
  updated_at: string;
}

/*
 * Estatística já enriquecida com o perfil do jogador (nome/foto), para exibição.
 */
export interface PlayerStatComJogador extends PlayerStat {
  jogadorNome: string | null;
  jogadorFoto: string | null;
}
