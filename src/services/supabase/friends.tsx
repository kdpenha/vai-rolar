import { supabase } from '@/integrations/supabase/client';
import {
  Friendship,
  FriendshipInfo,
  FriendEntry,
  FriendOverview,
  UserLite,
} from '@/types/friend';

/*
 * Camada de acesso a dados das AMIZADES e da BUSCA DE USUÁRIOS por nome.
 * Segue o padrão do projeto: as queries ficam aqui, não espalhadas nos componentes.
 *
 * Modelo (ver migration 20261216_amizades.sql):
 *   friendships(requester_id -> addressee_id, status 'pending'|'accepted').
 *   A RLS garante que o usuário só enxerga/altera as próprias relações, então as
 *   consultas aqui já vêm filtradas pelo backend; ainda assim filtramos por
 *   user_id nas queries para deixar a intenção explícita e as consultas enxutas.
 */

// -----------------------------------------------------------------------------
// BUSCA DE USUÁRIOS POR NOME
// -----------------------------------------------------------------------------

/*
 * Pesquisa usuários cujo `nome` contém o texto digitado (case-insensitive).
 * Lê de `profiles` (SELECT público no app). `excludeUserId` tira o próprio
 * usuário do resultado para ele não tentar se adicionar. Retorna no máximo
 * `limit` nomes para a busca ficar leve.
 */
export async function searchUsers(
  query: string,
  excludeUserId?: string,
  limit = 20,
): Promise<UserLite[]> {
  const termo = query.trim();
  if (termo.length < 2) return []; // evita varrer a tabela com 1 letra

  let q = supabase
    .from('profiles')
    .select('id, nome, position, photo_url')
    // ilike + % faz o "contém" sem diferenciar maiúsculas/minúsculas.
    .ilike('nome', `%${termo}%`)
    .order('nome', { ascending: true })
    .limit(limit);

  if (excludeUserId) q = q.neq('id', excludeUserId);

  const { data, error } = await q;
  if (error || !data) return [];

  return data.map((p) => ({
    id: p.id,
    nome: p.nome,
    position: p.position,
    photoUrl: p.photo_url,
  }));
}

// -----------------------------------------------------------------------------
// LEITURA DAS RELAÇÕES
// -----------------------------------------------------------------------------

/*
 * Converte uma linha crua de friendships em FriendshipInfo (status + direção)
 * SEMPRE relativa ao usuário atual (`me`): se eu sou o requester, o convite é
 * 'outgoing'; se sou o addressee, é 'incoming'.
 */
function toInfo(row: Friendship, me: string): FriendshipInfo {
  return {
    id: row.id,
    status: row.status,
    direction: row.requester_id === me ? 'outgoing' : 'incoming',
  };
}

/*
 * Situação da amizade entre o usuário atual e UM outro usuário (para a página de
 * perfil e para o botão de amizade). Retorna null se não há relação nenhuma.
 */
export async function getFriendshipWith(
  me: string,
  otherUserId: string,
): Promise<FriendshipInfo | null> {
  // Busca a linha do par nas duas direções possíveis.
  const { data, error } = await supabase
    .from('friendships')
    .select('*')
    .or(
      `and(requester_id.eq.${me},addressee_id.eq.${otherUserId}),` +
        `and(requester_id.eq.${otherUserId},addressee_id.eq.${me})`,
    )
    .maybeSingle();

  if (error || !data) return null;
  return toInfo(data as Friendship, me);
}

/*
 * Carrega tudo que envolve o usuário atual numa só ida ao banco (amigos aceitos,
 * convites recebidos e convites enviados), já enriquecido com o perfil do OUTRO
 * usuário de cada relação. É o que a tela "Amigos" consome.
 *
 * Faz 2 consultas: todas as friendships do usuário + os profiles dos envolvidos
 * (mesmo padrão de getFeedbacksBySeries, pois friendships referencia auth.users,
 * não profiles).
 */
export async function getFriendOverview(me: string): Promise<FriendOverview> {
  const vazio: FriendOverview = { friends: [], incoming: [], outgoing: [] };

  const { data: rows, error } = await supabase
    .from('friendships')
    .select('*')
    .or(`requester_id.eq.${me},addressee_id.eq.${me}`)
    .order('updated_at', { ascending: false });

  if (error || !rows || rows.length === 0) return vazio;

  // Ids dos "outros" usuários (o amigo/convidado/convidante) para buscar perfis.
  const outrosIds = [
    ...new Set(
      rows.map((r) => (r.requester_id === me ? r.addressee_id : r.requester_id)),
    ),
  ];

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, nome, position, photo_url')
    .in('id', outrosIds);

  const perfilPorId = new Map(
    (profiles ?? []).map((p) => [
      p.id,
      { id: p.id, nome: p.nome, position: p.position, photoUrl: p.photo_url } as UserLite,
    ]),
  );

  const out: FriendOverview = { friends: [], incoming: [], outgoing: [] };

  (rows as Friendship[]).forEach((row) => {
    const outroId = row.requester_id === me ? row.addressee_id : row.requester_id;
    const user = perfilPorId.get(outroId) ?? {
      id: outroId,
      nome: null,
      position: null,
      photoUrl: null,
    };
    const entry: FriendEntry = { user, friendship: toInfo(row, me) };

    if (row.status === 'accepted') out.friends.push(entry);
    else if (entry.friendship.direction === 'incoming') out.incoming.push(entry);
    else out.outgoing.push(entry);
  });

  return out;
}

/*
 * Conta quantos convites de amizade estão AGUARDANDO resposta do usuário atual
 * (convites recebidos e ainda pendentes). É o número do "badge" no ícone de
 * Amigos do Header. Usa count exato sem trazer as linhas (head: true).
 */
export async function countIncomingRequests(me: string): Promise<number> {
  const { count, error } = await supabase
    .from('friendships')
    .select('id', { count: 'exact', head: true })
    .eq('addressee_id', me)
    .eq('status', 'pending');

  if (error) return 0;
  return count ?? 0;
}

// -----------------------------------------------------------------------------
// AÇÕES
// -----------------------------------------------------------------------------

/*
 * Envia uma solicitação de amizade. A RLS exige requester_id = auth.uid() e
 * status 'pending' (ambos garantidos aqui). O índice único do par impede
 * convites duplicados em qualquer direção — nesse caso o insert retorna erro,
 * que o chamador trata como "já existe relação".
 */
export async function sendFriendRequest(requesterId: string, addresseeId: string) {
  return supabase
    .from('friendships')
    .insert({ requester_id: requesterId, addressee_id: addresseeId, status: 'pending' });
}

/*
 * Aceita um convite recebido. Só o destinatário consegue (RLS); por isso
 * filtramos por id — o backend valida que o auth.uid() é o addressee.
 */
export async function acceptFriendRequest(friendshipId: string) {
  return supabase
    .from('friendships')
    .update({ status: 'accepted' })
    .eq('id', friendshipId);
}

/*
 * Remove a relação pelo id. Serve para os três casos, já que todos apagam a
 * linha: cancelar um convite enviado, recusar um recebido e desfazer a amizade.
 * A RLS garante que só um dos dois envolvidos consegue apagar.
 */
export async function removeFriendship(friendshipId: string) {
  return supabase.from('friendships').delete().eq('id', friendshipId);
}
