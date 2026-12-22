import { Nivel } from './level';
import { PlayerStat } from './playerStats';

/*
 * Resumo de uma pelada pronto para a arte de compartilhamento ("card da pelada").
 *
 * É o objeto único que o estúdio de compartilhamento (feature "Compartilhar
 * atividade", ver helpful/compartilhar-atividade-proposta.md) consome para
 * desenhar os overlays sobre a foto/vídeo. Ele agrega — numa estrutura chapada e
 * fácil de desenhar — tudo que vem de várias fontes do app (courts, attendances,
 * player_stats), para a camada de UI não precisar conhecer o esquema do banco.
 *
 * Observações de domínio:
 *  - O app NÃO rastreia GPS/atividade: não há distância nem ritmo. As métricas
 *    são de basquete (duração, participantes, pontos/assistências/rebotes/3pt).
 *  - Estatísticas anuladas por denúncias (player_stats.anulada) são IGNORADAS nas
 *    somas e no MVP (mesma regra dos rankings do app).
 *  - O bloco de MVP só deve aparecer na arte quando o PRÓPRIO usuário foi o MVP
 *    (campo `souMvp`) — o jogador celebra o próprio feito, não o de outro.
 */
export interface ActivitySummary {
  courtId: string;
  nomeLocal: string;
  label: string | null;
  nivel: Nivel;
  /** data_hora da pelada (ISO string, como vem de courts). */
  data: string;
  /** Duração em minutos (started_at -> ended_at); null quando não dá para calcular. */
  duracaoMin: number | null;
  /** Nº de confirmados na pelada (count de attendances). */
  participantes: number;
  /** Foto da quadra (courts.photo_url), oferecida como fundo opcional; null se não houver. */
  fotoQuadra: string | null;
  /** Soma dos números de TODOS os jogadores (apenas estatísticas não anuladas). */
  totalPelada: {
    pontos: number;
    assistencias: number;
    rebotes: number;
    bolasTres: number;
    roubos: number;
    tocos: number;
  };
  /** Estatística do usuário logado nesta pelada (null se ele não informou). */
  meusNumeros: PlayerStat | null;
  /** true apenas quando o usuário logado foi o MVP (maior score) desta pelada. */
  souMvp: boolean;
  /** Dados do MVP da pelada; exibir na arte somente quando `souMvp` for true. */
  mvp: { pontos: number; score: number } | null;
}
