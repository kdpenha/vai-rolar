import { startOfWeek, endOfWeek, subWeeks } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';

/*
 * MVP da semana (automático) de uma pelada recorrente.
 *
 * Agrega as estatísticas (player_stats) de TODAS as edições daquela série dentro
 * de cada semana (segunda a domingo) e rankeia os jogadores por uma pontuação de
 * destaque. O MVP da semana é o 1º do ranking.
 *
 * Fórmula de destaque (alinhada com o autor):
 *   score = pontos + 1.3*assistências + bolas de 3 + rebotes + roubos + tocos
 *   (assistências pesam 1.3; o resto peso 1; desempate por pontos)
 *
 * JANELA LIMITADA: considera só as ÚLTIMAS 3 SEMANAS (semana atual + 2
 * anteriores). Isso evita uma consulta extensa — filtra as edições por data_hora
 * a partir do início dessa janela.
 */

// Peso da fórmula de destaque. Assistências pesam 1.3; pontos, bolas de 3,
// rebotes, roubos e tocos pesam 1 cada.
export function scoreDestaque(t: {
  pontos: number;
  assistencias: number;
  bolasTres: number;
  rebotes: number;
  roubos: number;
  tocos: number;
}): number {
  return t.pontos + 1.3 * t.assistencias + t.bolasTres + t.rebotes + t.roubos + t.tocos;
}

// Jogador rankeado na semana. IMPORTANTE: pontos/assistencias/bolasTres/rebotes
// são MÉDIAS POR PARTIDA (1 casa decimal), não a soma da semana — a média
// normaliza quem jogou mais partidas (D4). `score` é a pontuação de destaque
// calculada sobre essas médias, e `jogos` é em quantas PARTIDAS da semana o
// jogador informou números (contexto da média).
export interface RankedPlayer {
  userId: string;
  nome: string | null;
  foto: string | null;
  pontos: number;
  assistencias: number;
  bolasTres: number;
  rebotes: number;
  roubos: number;
  tocos: number;
  jogos: number;
  score: number;
}

export interface WeeklyMvpWeek {
  weekStart: string; // 'YYYY-MM-DD' (segunda-feira)
  weekEnd: string;   // 'YYYY-MM-DD' (domingo)
  edicoes: number;   // nº de edições realizadas naquela semana
  ranking: RankedPlayer[]; // jogadores com estatística, do melhor ao pior
}

// Converte o data_hora do Supabase em Date (mesmo tratamento do resto do app).
function toDate(value: string): Date {
  return new Date(value.replace(' ', 'T'));
}

// Chave da semana (segunda-feira) em 'YYYY-MM-DD'.
function weekKey(d: Date): string {
  return startOfWeek(d, { weekStartsOn: 1 }).toISOString().slice(0, 10);
}

export async function getWeeklyMvps(seriesId: string): Promise<WeeklyMvpWeek[]> {
  const now = new Date();
  // Início da janela = segunda-feira de 2 semanas atrás (cobre 3 semanas).
  const windowStart = startOfWeek(subWeeks(now, 2), { weekStartsOn: 1 });

  // Edições realizadas (já ocorreram) dentro da janela de 3 semanas.
  const { data: editions } = await supabase
    .from('courts')
    .select('id, data_hora')
    .eq('series_id', seriesId)
    .gte('data_hora', windowStart.toISOString())
    .lte('data_hora', now.toISOString());

  if (!editions || editions.length === 0) return [];

  // Mapeia cada edição à sua semana e conta edições por semana.
  const courtWeek = new Map<string, string>();     // court_id -> weekKey
  const edicoesPorSemana = new Map<string, number>();
  editions.forEach((e) => {
    const key = weekKey(toDate(e.data_hora));
    courtWeek.set(e.id, key);
    edicoesPorSemana.set(key, (edicoesPorSemana.get(key) ?? 0) + 1);
  });

  // Lançamentos por PARTIDA dessas edições (consulta limitada aos ids da janela).
  // A média é por partida (D4): cada linha de partida_stats conta como 1 jogo.
  const courtIds = editions.map((e) => e.id);
  const { data: stats } = await supabase
    .from('partida_stats')
    .select('court_id, user_id, pontos, assistencias, bolas_tres, rebotes, roubos, tocos')
    .in('court_id', courtIds)
    // Partidas anuladas por denúncias não concorrem a MVP.
    .eq('anulada', false);

  // Perfis dos jogadores (junta por id — padrão do projeto).
  const userIds = [...new Set((stats ?? []).map((s) => s.user_id))];
  const { data: profiles } = userIds.length
    ? await supabase.from('profiles').select('id, nome, photo_url').in('id', userIds)
    : { data: [] as { id: string; nome: string; photo_url: string }[] };
  const perfil = new Map((profiles ?? []).map((p) => [p.id, { nome: p.nome, foto: p.photo_url }]));

  // Agrega por semana -> jogador. Soma as edições da semana e conta em quantas o
  // jogador informou números (`jogos`), para depois tirar a MÉDIA por jogo.
  type Tot = { pontos: number; assistencias: number; bolasTres: number; rebotes: number; roubos: number; tocos: number; jogos: number };
  const agg = new Map<string, Map<string, Tot>>();
  (stats ?? []).forEach((s) => {
    const key = courtWeek.get(s.court_id);
    if (!key) return;
    const porJogador = agg.get(key) ?? new Map<string, Tot>();
    const cur = porJogador.get(s.user_id) ?? { pontos: 0, assistencias: 0, bolasTres: 0, rebotes: 0, roubos: 0, tocos: 0, jogos: 0 };
    cur.pontos += s.pontos ?? 0;
    cur.assistencias += s.assistencias ?? 0;
    cur.bolasTres += s.bolas_tres ?? 0;
    cur.rebotes += s.rebotes ?? 0;
    cur.roubos += s.roubos ?? 0;
    cur.tocos += s.tocos ?? 0;
    cur.jogos += 1;
    porJogador.set(s.user_id, cur);
    agg.set(key, porJogador);
  });

  // Monta as semanas (a partir das que tiveram edições), com o ranking ordenado.
  const semanas: WeeklyMvpWeek[] = [...edicoesPorSemana.keys()].map((key) => {
    // Arredonda a média para 1 casa decimal (só para exibição).
    const media1 = (v: number, jogos: number) => (jogos ? Math.round((v / jogos) * 10) / 10 : 0);

    const porJogador = agg.get(key) ?? new Map<string, Tot>();
    const ranking: RankedPlayer[] = [...porJogador.entries()]
      .map(([userId, t]) => {
        // Médias por jogo (o que é exibido) e o score calculado sobre elas, para
        // que o ranking fique coerente com os números mostrados.
        const mediaPontos = media1(t.pontos, t.jogos);
        const mediaAssist = media1(t.assistencias, t.jogos);
        const mediaBolas = media1(t.bolasTres, t.jogos);
        const mediaReb = media1(t.rebotes, t.jogos);
        const mediaRoubos = media1(t.roubos, t.jogos);
        const mediaTocos = media1(t.tocos, t.jogos);
        return {
          userId,
          nome: perfil.get(userId)?.nome ?? null,
          foto: perfil.get(userId)?.foto ?? null,
          pontos: mediaPontos,
          assistencias: mediaAssist,
          bolasTres: mediaBolas,
          rebotes: mediaReb,
          roubos: mediaRoubos,
          tocos: mediaTocos,
          jogos: t.jogos,
          score: scoreDestaque({
            pontos: mediaPontos,
            assistencias: mediaAssist,
            bolasTres: mediaBolas,
            rebotes: mediaReb,
            roubos: mediaRoubos,
            tocos: mediaTocos,
          }),
        };
      })
      // melhor score (média) primeiro; empate desempata pela média de pontos
      .sort((a, b) => b.score - a.score || b.pontos - a.pontos);

    const ws = new Date(`${key}T00:00:00`);
    return {
      weekStart: key,
      weekEnd: endOfWeek(ws, { weekStartsOn: 1 }).toISOString().slice(0, 10),
      edicoes: edicoesPorSemana.get(key) ?? 0,
      ranking,
    };
  });

  // Mais recentes primeiro; no máximo 3 semanas.
  semanas.sort((a, b) => (a.weekStart < b.weekStart ? 1 : -1));
  return semanas.slice(0, 3);
}
