import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import {
  getNotifications,
  countUnreadNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '@/services/supabase/notifications';
import { AppNotification } from '@/types/notification';

/*
 * useNotifications — estado da CENTRAL DE NOTIFICAÇÕES in-app (sino no Header).
 *
 * Junta a lista de avisos + a contagem de NÃO LIDAS (badge) e expõe as ações de
 * marcar como lida. Mantém tudo fresco sem depender de reload, recarregando:
 *   - ao logar/deslogar (muda user.id);
 *   - quando a aba volta ao foco (visibilitychange) — pega o que chegou em 2º plano;
 *   - em tempo real: assina via Supabase Realtime o INSERT/UPDATE das PRÓPRIAS
 *     notificações (as linhas são gravadas por gatilhos no banco, então o cliente
 *     não "sabe" quando chega um aviso — o Realtime avisa).
 *
 * O Realtime é best-effort: se não estiver habilitado no projeto, o foco da aba
 * ainda atualiza. Ver use-realtime-courts.ts para o mesmo padrão de canal.
 *
 * Visitante deslogado: lista vazia e contagem 0, sem consultar o banco.
 */
export function useNotifications() {
  const { user } = useAuth();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);

  // Guarda o user.id atual para o callback do canal (que é montado uma vez).
  const userIdRef = useRef<string | null>(null);
  userIdRef.current = user?.id ?? null;

  // Recarrega lista + contagem de não lidas numa ida só por cada.
  const refresh = useCallback(async () => {
    const uid = userIdRef.current;
    if (!uid) {
      setItems([]);
      setUnread(0);
      return;
    }
    setLoading(true);
    const [lista, naoLidas] = await Promise.all([
      getNotifications(uid),
      countUnreadNotifications(uid),
    ]);
    setItems(lista);
    setUnread(naoLidas);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!user) {
      setItems([]);
      setUnread(0);
      return;
    }

    refresh();

    // Atualiza ao voltar o foco da aba.
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisibility);

    // Realtime das PRÓPRIAS notificações (filtra por user_id no servidor).
    const canal = supabase
      .channel(`notifications-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => refresh(),
      )
      .subscribe();

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      supabase.removeChannel(canal);
    };
  }, [user, refresh]);

  // Marca UMA como lida: atualiza no banco e, de forma otimista, no estado local
  // (não espera o Realtime para o badge cair na hora).
  const markRead = useCallback(async (id: string) => {
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, lida: true } : n)),
    );
    setUnread((u) => Math.max(0, u - 1));
    await markNotificationRead(id);
  }, []);

  // Marca TODAS como lidas.
  const markAllRead = useCallback(async () => {
    const uid = userIdRef.current;
    if (!uid) return;
    setItems((prev) => prev.map((n) => ({ ...n, lida: true })));
    setUnread(0);
    await markAllNotificationsRead(uid);
  }, []);

  return { items, unread, loading, refresh, markRead, markAllRead };
}
