/*
 * Tipos da CENTRAL DE NOTIFICAÇÕES in-app (sino no Header).
 *
 * As notificações ficam na tabela `notifications` (ver a migration
 * 20261221_notificacoes_inapp.sql). São GRAVADAS por gatilhos no banco nos mesmos
 * 4 eventos do push e LIDAS pelo usuário dono (RLS privada). Diferente do push,
 * que avisa em background, estas ficam guardadas e aparecem na lista do sino.
 */

// Os 4 eventos do banco (iguais aos do push) + 1 tipo SÓ DO CLIENTE:
// 'novidades' NÃO vem da tabela notifications — é um aviso sintético do sino
// sobre atualizações do app, controlado por localStorage (ver NotificationBell
// e src/lib/changelog.ts). Usado para escolher ícone/estilo.
export type NotificationTipo =
  | 'friend_request' // pedido de amizade recebido
  | 'mural_comment'  // recado novo no seu mural
  | 'pelada_inicio'  // pelada que você confirmou está perto de começar
  | 'pelada_fim'     // pelada que você jogou terminou (informar estatísticas)
  | 'mvp_semana'     // você foi eleito o MVP da semana de uma pelada recorrente
  | 'novidades';     // (cliente) houve atualizações no app — abre o changelog

// Uma notificação já no formato que a UI consome (camelCase, como o resto do app).
export interface AppNotification {
  id: string;
  tipo: NotificationTipo;
  titulo: string;           // linha principal (sempre presente)
  corpo: string | null;     // detalhe opcional
  url: string | null;       // deep link interno para onde o clique leva
  lida: boolean;            // já lida? (alimenta o badge de não lidas)
  createdAt: string;        // ISO/`timestamptz` cru do banco (formatado na UI)
  actorId: string | null;   // quem gerou (amizade/mural); nulo em eventos de pelada
  courtId: string | null;   // pelada relacionada; nulo em amizade/mural
}
