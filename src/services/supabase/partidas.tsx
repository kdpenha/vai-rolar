import { supabase } from '@/integrations/supabase/client';
import { Partida } from '@/types/partida';
import { PartidaStat, PartidaStatComJogador, JogadorPeladaAgg } from '@/types/partidaStats';
import { scoreDestaque } from './weeklyMvp';

/*
 * Camada de acesso a dados das PARTIDAS e das estatísticas por partida
 * (tabelas `partidas` e `partida_stats` — migration 20261222_estatisticas_partidas.sql).
 *
 * Modelo (ver helpful/estatisticas-por-partida.md): uma pelada (court) tem N
 * partidas; cada jogador lança os PRÓPRIOS números por partida (auto-lançamento,
 * D1), escolhendo o lado A/B (D8). A exibição é por MÉDIA por partida (D4/D9); o
 * total e o nº de partidas ficam como contexto.
 */

// ---------------------------------------------------------------------------
// PARTIDAS (criar / listar / encerrar / excluir) — gestão é do dono/admin (D3).
// A permissão de verdade é a RLS de `partidas`; aqui só montamos as chamadas.
// ---------------------------------------------------------------------------

/*
 * Lista as partidas de uma pelada, em ordem (Partida 1, 2, 3…).
 */
export async function getPartidasByCourt(courtId: string): Promise<Partida[]> {
  const { data } = await supabase
    .from('partidas')
    .select('*')
    .eq('court_id', courtId)
    .order('numero', { ascending: true });
  return (data ?? []) as Partida[];
}

/*
 * Cria a próxima partida de uma pelada. O `numero` é calculado como (maior
 * número atual + 1) no cliente; o UNIQUE (court_id, numero) no banco protege de
 * corrida. `ponto_alvo` é configurável (default 16 — D2).
 */
export async function createPartida(params: {
  courtId: string;
  seriesId: string | null;
  createdBy: string;
  pontoAlvo?: number;
}) {
  const { courtId, seriesId, createdBy, pontoAlvo = 16 } = params;

  // Próximo número = quantas partidas já existem + 1.
  const { data: existentes } = await supabase
    .from('partidas')
    .select('numero')
    .eq('court_id', courtId)
    .order('numero', { ascending: false })
    .limit(1);
  const proximo = (existentes?.[0]?.numero ?? 0) + 1;

  return supabase
    .from('partidas')
    .insert({
      court_id: courtId,
      series_id: seriesId,
      numero: proximo,
      ponto_alvo: pontoAlvo,
      status: 'em_andamento',
      created_by: createdBy,
    })
    .select()
    .single();
}

/*
 * Marca uma partida como encerrada (ou reabre, passando 'em_andamento').
 */
export async function setPartidaStatus(partidaId: string, status: 'em_andamento' | 'encerrada') {
  return supabase.from('partidas').update({ status }).eq('id', partidaId);
}

/*
 * Exclui uma partida (leva junto os lançamentos dela por ON DELETE CASCADE).
 */
export async function deletePartida(partidaId: string) {
  return supabase.from('partidas').delete().eq('id', partidaId);
}

// ---------------------------------------------------------------------------
// LANÇAMENTOS (partida_stats) — cada jogador lança o SEU (auto-lançamento, D1).
// ---------------------------------------------------------------------------

/*
 * Carrega TODOS os lançamentos de uma pelada (de todas as partidas), já com o
 * perfil (nome/foto) de cada jogador. Base tanto da lista por partida quanto do
 * agregado por média da pelada.
 */
export async function getPartidaStatsByCourt(courtId: string): Promise<PartidaStatComJogador[]> {
  const { data: stats } = await supabase
    .from('partida_stats')
    .select('*')
    .eq('court_id', courtId);

  if (!stats || stats.length === 0) return [];

  // Perfis (sem FK direta; junta por id — padrão do projeto).
  const userIds = [...new Set(stats.map((s) => s.user_id))];
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, nome, photo_url')
    .in('id', userIds);
  const perfilPorId = new Map(
    (profiles ?? []).map((p) => [p.id, { nome: p.nome, photo_url: p.photo_url }]),
  );

  return stats.map((s) => {
    const perfil = perfilPorId.get(s.user_id);
    return {
      ...(s as PartidaStat),
      jogadorNome: perfil?.nome ?? null,
      jogadorFoto: perfil?.photo_url ?? null,
    };
  });
}

/*
 * Carrega os lançamentos de TODAS as edições de uma série (por series_id), com o
 * perfil de cada jogador. Base da aba "Estatísticas" do recorrente (StatsList).
 */
export async function getPartidaStatsBySeries(seriesId: string): Promise<PartidaStatComJogador[]> {
  const { data: stats } = await supabase
    .from('partida_stats')
    .select('*')
    .eq('series_id', seriesId);

  if (!stats || stats.length === 0) return [];

  const userIds = [...new Set(stats.map((s) => s.user_id))];
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, nome, photo_url')
    .in('id', userIds);
  const perfilPorId = new Map(
    (profiles ?? []).map((p) => [p.id, { nome: p.nome, photo_url: p.photo_url }]),
  );

  return stats.map((s) => {
    const perfil = perfilPorId.get(s.user_id);
    return {
      ...(s as PartidaStat),
      jogadorNome: perfil?.nome ?? null,
      jogadorFoto: perfil?.photo_url ?? null,
    };
  });
}

/*
 * Cria/atualiza o lançamento do PRÓPRIO jogador numa partida (upsert por
 * partida_id+user_id). A RLS garante que só o dono grava, que ele participou da
 * pelada e que a estatística daquela partida não está anulada. O trigger do teto
 * no banco rejeita se a soma do lado passar do ponto_alvo (erro tratado na UI).
 */
export async function upsertMyPartidaStat(params: {
  partidaId: string;
  courtId: string;
  seriesId: string | null;
  userId: string;
  lado?: 'A' | 'B' | null;
  pontos?: number | null;
  assistencias?: number | null;
  rebotes?: number | null;
  bolasTres?: number | null;
  roubos?: number | null;
  tocos?: number | null;
}) {
  const {
    partidaId, courtId, seriesId, userId,
    lado = null, pontos = null, assistencias = null, rebotes = null, bolasTres = null,
    roubos = null, tocos = null,
  } = params;

  return supabase
    .from('partida_stats')
    .upsert(
      {
        partida_id: partidaId,
        court_id: courtId,
        series_id: seriesId,
        user_id: userId,
        lado,
        pontos,
        assistencias,
        rebotes,
        bolas_tres: bolasTres,
        roubos,
        tocos,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'partida_id,user_id' },
    );
}

/*
 * Remove o lançamento do próprio jogador numa partida.
 */
export async function deleteMyPartidaStat(partidaId: string, userId: string) {
  return supabase.from('partida_stats').delete().eq('partida_id', partidaId).eq('user_id', userId);
}

// ---------------------------------------------------------------------------
// AGREGAÇÃO por MÉDIA (D4/D9) — a visão principal da pelada.
// ---------------------------------------------------------------------------

/*
 * Agrega os lançamentos de uma pelada por jogador: soma (total), nº de partidas
 * jogadas e MÉDIA por partida (1 casa decimal). Só partidas NÃO anuladas entram.
 * O `score` de destaque é calculado SOBRE AS MÉDIAS, para o ranking/MVP ficar
 * coerente com o número exibido.
 *
 * `penaltyByUser` (opcional): fração de PERDA de MVP por jogador, vinda dos votos
 * de "fominha"/"joga sujo" (ver src/services/supabase/peladaVotes.tsx). Quando
 * informada, o score que ORDENA o ranking/MVP vira `scoreBruto * (1 - penalidade)`
 * — assim quem a galera elegeu fominha/joga sujo perde peso na corrida de MVP.
 *
 * Retorna a lista já ordenada (melhor score — JÁ penalizado — primeiro; desempate
 * pela média de pontos).
 */
export function agregarPelada(
  stats: PartidaStatComJogador[],
  penaltyByUser?: Map<string, { total: number }>,
): JogadorPeladaAgg[] {
  type Acc = {
    nome: string | null; foto: string | null;
    pontos: number; assistencias: number; rebotes: number; bolasTres: number; roubos: number; tocos: number;
    partidas: number;
  };
  const porUser = new Map<string, Acc>();

  stats
    .filter((s) => !s.anulada)
    .forEach((s) => {
      const cur = porUser.get(s.user_id) ?? {
        nome: s.jogadorNome, foto: s.jogadorFoto,
        pontos: 0, assistencias: 0, rebotes: 0, bolasTres: 0, roubos: 0, tocos: 0, partidas: 0,
      };
      cur.pontos += s.pontos ?? 0;
      cur.assistencias += s.assistencias ?? 0;
      cur.rebotes += s.rebotes ?? 0;
      cur.bolasTres += s.bolas_tres ?? 0;
      cur.roubos += s.roubos ?? 0;
      cur.tocos += s.tocos ?? 0;
      cur.partidas += 1;
      porUser.set(s.user_id, cur);
    });

  const media1 = (v: number, n: number) => (n ? Math.round((v / n) * 10) / 10 : 0);

  return [...porUser.entries()]
    .map(([userId, a]) => {
      const media = {
        pontos: media1(a.pontos, a.partidas),
        assistencias: media1(a.assistencias, a.partidas),
        rebotes: media1(a.rebotes, a.partidas),
        bolasTres: media1(a.bolasTres, a.partidas),
        roubos: media1(a.roubos, a.partidas),
        tocos: media1(a.tocos, a.partidas),
      };
      const scoreBruto = scoreDestaque({
        pontos: media.pontos,
        assistencias: media.assistencias,
        bolasTres: media.bolasTres,
        rebotes: media.rebotes,
        roubos: media.roubos,
        tocos: media.tocos,
      });
      // Penalidade de votos (fominha/joga sujo): reduz o peso na corrida de MVP.
      const penalidade = Math.min(1, penaltyByUser?.get(userId)?.total ?? 0);
      const score = scoreBruto * (1 - penalidade);
      return {
        userId,
        nome: a.nome,
        foto: a.foto,
        partidasJogadas: a.partidas,
        total: {
          pontos: a.pontos, assistencias: a.assistencias, rebotes: a.rebotes,
          bolasTres: a.bolasTres, roubos: a.roubos, tocos: a.tocos,
        },
        media,
        score,
        scoreBruto,
        penalidade,
      };
    })
    // Ordena pelo score JÁ penalizado; desempate pela média de pontos.
    .sort((x, y) => y.score - x.score || y.media.pontos - x.media.pontos);
}
