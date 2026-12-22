import { supabase } from '@/integrations/supabase/client';
import { AppNotification, NotificationTipo } from '@/types/notification';

/*
 * Camada de acesso a dados da CENTRAL DE NOTIFICAÇÕES in-app (sino no Header).
 * Segue o padrão do projeto: as queries ficam aqui, não espalhadas nos componentes.
 *
 * Modelo (ver migration 20261221_notificacoes_inapp.sql): a tabela `notifications`
 * é gravada por gatilhos no banco; o app só LÊ as próprias, MARCA como lida e
 * APAGA (RLS privada por user_id). Ninguém insere pelo cliente.
 */

// Converte uma linha crua de `notifications` no formato camelCase da UI.
function toAppNotification(row: {
  id: string;
  tipo: string;
  titulo: string;
  corpo: string | null;
  url: string | null;
  lida: boolean;
  created_at: string;
  actor_id: string | null;
  court_id: string | null;
}): AppNotification {
  return {
    id: row.id,
    tipo: row.tipo as NotificationTipo,
    titulo: row.titulo,
    corpo: row.corpo,
    url: row.url,
    lida: row.lida,
    createdAt: row.created_at,
    actorId: row.actor_id,
    courtId: row.court_id,
  };
}

/*
 * Lista as notificações do usuário, mais novas primeiro. `limit` segura o tamanho
 * da lista do sino (as antigas raramente importam). A RLS já restringe ao dono;
 * ainda assim filtramos por `user_id` para deixar a intenção explícita e a query
 * enxuta (bate com o índice (user_id, created_at desc)).
 */
export async function getNotifications(
  userId: string,
  limit = 30,
): Promise<AppNotification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('id, tipo, titulo, corpo, url, lida, created_at, actor_id, court_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error || !data) return [];
  return data.map(toAppNotification);
}

/*
 * Conta quantas notificações estão NÃO LIDAS — é o número do badge do sino.
 * Usa count exato sem trazer as linhas (head: true), como o badge de amizades.
 */
export async function countUnreadNotifications(userId: string): Promise<number> {
  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('lida', false);

  if (error) return 0;
  return count ?? 0;
}

/*
 * Marca UMA notificação como lida (ao clicar nela). A RLS garante que só o dono
 * consegue; por isso filtramos só pelo id.
 */
export async function markNotificationRead(id: string) {
  return supabase.from('notifications').update({ lida: true }).eq('id', id);
}

/*
 * Marca TODAS as notificações do usuário como lidas ("marcar todas como lidas").
 * Filtra por `lida = false` para não reescrever as que já estavam lidas.
 */
export async function markAllNotificationsRead(userId: string) {
  return supabase
    .from('notifications')
    .update({ lida: true })
    .eq('user_id', userId)
    .eq('lida', false);
}

/*
 * Apaga uma notificação da lista. RLS garante que só o dono apaga a própria.
 */
export async function deleteNotification(id: string) {
  return supabase.from('notifications').delete().eq('id', id);
}
