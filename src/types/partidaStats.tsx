/*
 * Estatística auto-reportada por um jogador numa PARTIDA (tabela partida_stats).
 * Uma linha por (partida_id, user_id). Os números são informados pelo próprio
 * jogador que participou. `lado` é o time (A/B) na partida — base do teto de
 * pontos por lado (ver migration 20261222_estatisticas_partidas.sql).
 */
export interface PartidaStat {
  id: string;
  partida_id: string;
  court_id: string;
  series_id: string | null; // null em pelada avulsa
  user_id: string;
  lado: 'A' | 'B' | null;
  pontos: number | null;
  assistencias: number | null;
  rebotes: number | null;
  bolas_tres: number | null;
  roubos: number | null; // roubos de bola (steals)
  tocos: number | null;  // tocos/bloqueios (blocks)
  // true quando a estatística DAQUELA PARTIDA foi anulada por denúncias.
  anulada: boolean;
  created_at: string;
  updated_at: string;
}

/*
 * Estatística de partida já enriquecida com o perfil do jogador (nome/foto).
 */
export interface PartidaStatComJogador extends PartidaStat {
  jogadorNome: string | null;
  jogadorFoto: string | null;
}

/*
 * Agregado de um jogador na PELADA inteira (soma das suas partidas válidas).
 * `media` é o número exibido como principal (cestinha/MVP/rankings); `total` e
 * `partidasJogadas` ficam disponíveis como contexto (e para o resumo Strava).
 * Só partidas NÃO anuladas entram nos agregados.
 */
export interface JogadorPeladaAgg {
  userId: string;
  nome: string | null;
  foto: string | null;
  partidasJogadas: number; // partidas (válidas) em que o jogador informou números
  total: { pontos: number; assistencias: number; rebotes: number; bolasTres: number; roubos: number; tocos: number };
  media: { pontos: number; assistencias: number; rebotes: number; bolasTres: number; roubos: number; tocos: number };
  // Pontuação de destaque calculada SOBRE AS MÉDIAS (base do MVP da pelada — D9),
  // JÁ COM a penalidade de votos (fominha/joga sujo) aplicada — é o número que
  // ordena o ranking/MVP.
  score: number;
  // Score de destaque ANTES da penalidade (contexto/transparência).
  scoreBruto: number;
  // Fração de perda de MVP por votos de fominha/joga sujo (0 se ninguém votou);
  // score = scoreBruto * (1 - penalidade).
  penalidade: number;
}
