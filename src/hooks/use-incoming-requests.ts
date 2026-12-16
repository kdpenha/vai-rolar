import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { countIncomingRequests } from '@/services/supabase/friends';

/*
 * useIncomingRequests — nº de convites de amizade aguardando resposta do usuário
 * logado. Alimenta o "badge" no ícone de Amigos do Header (ver funcionalidades.md).
 *
 * Mantém o número fresco sem depender de reload, recarregando quando:
 *   - o usuário loga/desloga (muda user.id);
 *   - a aba volta ao foco (visibilitychange) — pega convites chegados enquanto
 *     o app estava em segundo plano;
 *   - acontece uma mudança de amizade na própria sessão — o FriendButton dispara
 *     o evento FRIENDSHIPS_CHANGED_EVENT após cada ação (aceitar/recusar/etc.).
 *
 * Visitante deslogado: devolve 0 e não consulta o banco.
 */

// Nome do evento global emitido quando QUALQUER amizade muda na sessão, para o
// badge recalcular na hora. Emitido via emitFriendshipsChanged().
export const FRIENDSHIPS_CHANGED_EVENT = 'friendships:changed';

// Dispara o evento que faz o badge (e qualquer ouvinte) recarregar.
export function emitFriendshipsChanged() {
  window.dispatchEvent(new Event(FRIENDSHIPS_CHANGED_EVENT));
}

export function useIncomingRequests(): number {
  const { user } = useAuth();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!user) {
      setCount(0);
      return;
    }

    let ativo = true;
    const refresh = () => {
      countIncomingRequests(user.id).then((n) => {
        if (ativo) setCount(n);
      });
    };

    refresh();

    // Recarrega ao voltar o foco da aba.
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisibility);
    // Recarrega quando uma amizade muda na sessão.
    window.addEventListener(FRIENDSHIPS_CHANGED_EVENT, refresh);

    return () => {
      ativo = false;
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener(FRIENDSHIPS_CHANGED_EVENT, refresh);
    };
  }, [user]);

  return count;
}
