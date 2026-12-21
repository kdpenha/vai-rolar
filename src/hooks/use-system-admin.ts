import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { isSystemAdmin } from '@/services/supabase/badges';

/*
 * useSystemAdmin — diz se o usuário logado é ADMIN DO SISTEMA (pode gerenciar o
 * catálogo de badges e distribuí-las). Usado para mostrar/esconder o acesso ao
 * painel /admin/badges (no Header) e para proteger a própria página.
 *
 * Expõe também `loading` para a página de admin não "piscar" o conteúdo (ou o
 * redirect) antes de a checagem terminar. Visitante deslogado: isAdmin=false.
 *
 * Observação: isto é só UX. A segurança de verdade está na RLS do backend — um
 * não-admin não consegue criar/dar badges mesmo que force a rota.
 */
export function useSystemAdmin(): { isAdmin: boolean; loading: boolean } {
  const { user } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setIsAdmin(false);
      setLoading(false);
      return;
    }

    let ativo = true;
    setLoading(true);
    isSystemAdmin(user.id).then((ok) => {
      if (!ativo) return;
      setIsAdmin(ok);
      setLoading(false);
    });

    return () => {
      ativo = false;
    };
  }, [user]);

  return { isAdmin, loading };
}
