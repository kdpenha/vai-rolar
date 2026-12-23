import { supabase } from '@/integrations/supabase/client';
import { CategoriaVoto, VotoCategoriaInfo, PenalidadeMvp } from '@/types/peladaVotes';

/*
 * Camada de acesso a dados dos VOTOS de "fominha" e "joga sujo" (pelada_votes —
 * migration 20261222_votos_fominha_jogasujo.sql).
 *
 * No fim do basquete, quem participou pode votar em outro jogador em duas
 * categorias (prêmios negativos). O nº de votos vira uma PERDA percentual na
 * corrida de MVP da pelada: o peso total (scoreDestaque sobre as médias) é
 * reduzido. O cálculo da penalidade mora aqui no cliente (o banco só guarda os
 * votos), espelhando como a denúncia conta votos em statReports.tsx.
 */

// Chave do mapa de votos: categoria + jogador alvo.
export function voteKey(categoria: CategoriaVoto, targetUserId: string): string {
  return `${categoria}:${targetUserId}`;
}

/*
 * Penalidade (fração de perda de MVP) pelo nº de votos recebidos NUMA categoria:
 *   0–1 voto → 0% | 2 votos → 10% | 3 votos → 15% | 4 votos ou mais → 20%.
 * (Regra do autor: 1 voto AINDA NÃO penaliza; a perda sobe mais que o score bruto,
 *  que é uma soma alta — por isso 10/15/20%. As duas categorias somam, até −40%.)
 */
export function penalidadeVotos(votos: number): number {
  if (votos <= 1) return 0;
  if (votos <= 2) return 0.10;
  if (votos <= 3) return 0.15;
  return 0.20;
}

/*
 * Carrega os votos de uma pelada e devolve um Map `${categoria}:${target}` ->
 * { votos, voteiEu }. Jogadores sem voto não entram no mapa.
 */
export async function getVotesInfo(
  courtId: string,
  meId?: string | null,
): Promise<Map<string, VotoCategoriaInfo>> {
  const mapa = new Map<string, VotoCategoriaInfo>();

  const { data: votos } = await supabase
    .from('pelada_votes')
    .select('categoria, target_user_id, voter_user_id')
    .eq('court_id', courtId);

  (votos ?? []).forEach((v) => {
    const k = voteKey(v.categoria as CategoriaVoto, v.target_user_id);
    const cur = mapa.get(k) ?? { votos: 0, voteiEu: false };
    cur.votos += 1;
    if (meId && v.voter_user_id === meId) cur.voteiEu = true;
    mapa.set(k, cur);
  });

  return mapa;
}

/*
 * A partir do mapa de votos (getVotesInfo), calcula a penalidade de MVP por
 * jogador: a soma das penalidades das categorias "fominha" e "joga_sujo" (cada
 * uma no máx. 20%, logo até 40% somadas). Retorna Map `userId` -> PenalidadeMvp (só jogadores com
 * alguma penalidade entram).
 */
export function penaltyByUser(votesInfo: Map<string, VotoCategoriaInfo>): Map<string, PenalidadeMvp> {
  // Junta os votos por jogador (fominha + joga_sujo).
  const porUser = new Map<string, { fominha: number; jogaSujo: number }>();
  votesInfo.forEach((info, k) => {
    const [categoria, userId] = k.split(':') as [CategoriaVoto, string];
    const cur = porUser.get(userId) ?? { fominha: 0, jogaSujo: 0 };
    if (categoria === 'fominha') cur.fominha = info.votos;
    else cur.jogaSujo = info.votos;
    porUser.set(userId, cur);
  });

  const mapa = new Map<string, PenalidadeMvp>();
  porUser.forEach((v, userId) => {
    const fominha = penalidadeVotos(v.fominha);
    const jogaSujo = penalidadeVotos(v.jogaSujo);
    const total = fominha + jogaSujo;
    if (total > 0) mapa.set(userId, { fominha, jogaSujo, total });
  });
  return mapa;
}

/*
 * Devolve o voto atual do usuário logado em cada categoria nesta pelada (o
 * target_user_id em que ele votou, ou null se não votou). Como é UM voto por
 * categoria, basta achar a chave `${categoria}:${target}` com voteiEu = true.
 */
export function meuVotoPorCategoria(
  votesInfo: Map<string, VotoCategoriaInfo>,
): Record<CategoriaVoto, string | null> {
  const meu: Record<CategoriaVoto, string | null> = { fominha: null, joga_sujo: null };
  votesInfo.forEach((info, k) => {
    if (!info.voteiEu) return;
    const [categoria, target] = k.split(':') as [CategoriaVoto, string];
    meu[categoria] = target;
  });
  return meu;
}

/*
 * Registra o voto do usuário logado numa categoria (fominha/joga sujo). Como é UM
 * voto por categoria, PRIMEIRO apaga o voto anterior do eleitor nessa categoria
 * (se houver) — assim votar em outro jogador MOVE o voto — e DEPOIS insere o novo.
 * A RLS garante: só participante da pelada, nunca em si mesmo, e só em quem também
 * participou. O unique (court_id, categoria, voter_user_id) protege de corrida.
 */
export async function castVote(params: {
  courtId: string;
  seriesId: string | null;
  categoria: CategoriaVoto;
  targetUserId: string;
  voterId: string;
}) {
  const { courtId, seriesId, categoria, targetUserId, voterId } = params;

  // Remove o voto anterior do eleitor nessa categoria (move o voto para o novo alvo).
  await supabase
    .from('pelada_votes')
    .delete()
    .eq('court_id', courtId)
    .eq('categoria', categoria)
    .eq('voter_user_id', voterId);

  return supabase.from('pelada_votes').insert({
    court_id: courtId,
    series_id: seriesId,
    categoria,
    target_user_id: targetUserId,
    voter_user_id: voterId,
  });
}

/*
 * Retira o próprio voto de uma categoria (desfaz). Um voto por categoria, então
 * basta apagar por (pelada, categoria, eleitor). A RLS só deixa apagar o próprio.
 */
export async function removeVote(params: {
  courtId: string;
  categoria: CategoriaVoto;
  voterId: string;
}) {
  const { courtId, categoria, voterId } = params;
  return supabase
    .from('pelada_votes')
    .delete()
    .eq('court_id', courtId)
    .eq('categoria', categoria)
    .eq('voter_user_id', voterId);
}
