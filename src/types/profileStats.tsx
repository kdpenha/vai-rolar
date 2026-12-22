/*
 * Tipos das estatísticas do PERFIL de um jogador (tela /perfil e /jogador/:id).
 *
 * Tudo é derivado de tabelas que já existem (attendances + courts + player_stats
 * + profiles), sem tabela nova. O retorno separa dois universos distintos:
 *   - PRESENÇA: vale para QUALQUER jogo (avulso ou recorrente), vem de attendances.
 *   - DESEMPENHO: só existe em peladas recorrentes (player_stats), pois só lá o
 *     jogador informa pontos/assistências/rebotes/bolas de 3.
 *
 * Ver o plano em helpful/plano-estatisticas-perfil.md.
 */

// Cabeçalho do perfil (dados básicos do jogador).
export interface ProfilePerfil {
  id: string;
  nome: string | null;
  position: number | null; // 1 Armador … 5 Pivô
  photoUrl: string | null;
  membroDesde: string | null; // profiles.created_at (ISO)
}

// Bloco de PRESENÇA — considera apenas jogos já ocorridos (data_hora <= agora).
export interface ProfilePresenca {
  jogosDisputados: number;      // total de jogos em que o jogador esteve
  jogosNoMes: number;           // disputados no mês atual
  nivelPredominante: string | null; // nível mais frequente ('iniciante'|'intermediario'|'rachao')
  peladasRecorrentes: number;   // nº de séries distintas que frequenta (series_id)
  porDiaSemana: number[];       // 7 posições; índice 0 = domingo (Date.getDay())
}

// Totais/médias de uma estatística de desempenho.
export interface DesempenhoNumeros {
  pontos: number;
  assistencias: number;
  rebotes: number;
  bolasTres: number;
  roubos: number;
  tocos: number;
}

// Melhor jogo do jogador (maior pontuação de destaque).
export interface MelhorJogo {
  courtId: string;
  data: string | null; // data_hora da edição (ISO)
  pontos: number;
  score: number;        // score de destaque (ver weeklyMvp.scoreDestaque)
}

// Bloco de DESEMPENHO — só peladas recorrentes, estatísticas não anuladas.
export interface ProfileDesempenho {
  jogosComNumeros: number;   // denominador das médias (edições com números informados)
  totais: DesempenhoNumeros;
  medias: DesempenhoNumeros; // 1 casa decimal
  scoreTotal: number;
  scoreMedio: number;        // 1 casa decimal
  melhorJogo: MelhorJogo | null;
  anuladas: number;          // nº de estatísticas anuladas por denúncias (confiabilidade)
}

// Um ponto da série temporal de desempenho (base do gráfico de tendência).
export interface ProfileTendenciaPonto {
  courtId: string;
  data: string; // data_hora da edição (ISO), ordenado ascendente
  pontos: number;
  assistencias: number;
  rebotes: number;
  bolasTres: number;
  score: number;
}

// Retorno completo de getProfileStats.
export interface ProfileStats {
  perfil: ProfilePerfil | null;
  presenca: ProfilePresenca;
  desempenho: ProfileDesempenho;
  tendencia: ProfileTendenciaPonto[];
}
