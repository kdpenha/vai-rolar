/*
 * Tipos do sistema de amizades ("adicionar amigos") e da busca de usuários.
 *
 * A amizade é guardada em `friendships` com uma direção (quem convidou quem),
 * mas, do ponto de vista do produto, é uma relação entre dois usuários. Ver a
 * documentação em helpful/funcionalidades.md e a migration 20261216_amizades.sql.
 */

// Linha crua da tabela `friendships`.
export interface Friendship {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: 'pending' | 'accepted';
  created_at: string;
  updated_at: string;
}

// Direção da relação SEMPRE relativa ao usuário atual:
//   - 'outgoing': fui eu que enviei o convite;
//   - 'incoming': o convite foi enviado PARA mim.
export type FriendDirection = 'outgoing' | 'incoming';

// Situação da relação com um outro usuário, do ponto de vista do usuário atual.
// É o que o botão de amizade usa para decidir o que mostrar.
export interface FriendshipInfo {
  id: string;                 // id da linha em friendships (para aceitar/remover)
  status: 'pending' | 'accepted';
  direction: FriendDirection; // relativo ao usuário atual
}

// Perfil enxuto usado na busca de usuários e nas listas de amigos/convites.
export interface UserLite {
  id: string;
  nome: string | null;
  position: number | null; // 1 Armador … 5 Pivô (profiles.position)
  photoUrl: string | null;
}

// Um amigo (ou convite) já enriquecido com os dados do perfil do OUTRO usuário.
export interface FriendEntry {
  // Dados do outro usuário (o amigo / quem convidou / quem foi convidado).
  user: UserLite;
  // Dados da relação em si (id da linha para agir + direção/status).
  friendship: FriendshipInfo;
}

// Retorno agregado da tela de amigos: tudo que envolve o usuário atual.
export interface FriendOverview {
  friends: FriendEntry[];   // amizades aceitas
  incoming: FriendEntry[];  // convites recebidos aguardando resposta
  outgoing: FriendEntry[];  // convites que enviei e ainda estão pendentes
}
