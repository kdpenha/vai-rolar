import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

/*
 * useLivePeladas — peladas "rolando agora" em que o usuário LOGADO está
 * confirmado (tem presença). Base do banner da Home que convida o jogador a
 * informar a estatística (ver helpful/estatisticas-proposta.md, §5 / D5).
 *
 * "Rolando" segue a mesma regra dos feeds / do StatusBadge:
 *   status = 'live'  OU  (status = 'scheduled' e data_hora <= agora),
 *   e nunca 'finished'.
 *
 * Cobre peladas AVULSAS e RECORRENTES (qualquer linha de courts em que eu tenho
 * attendance). Visitante deslogado -> lista vazia (não consulta o banco).
 */

export interface LivePelada {
  id: string;
  nome_local: string;
  series_id: string | null; // só para contexto; o banner trata os dois casos igual
}

export function useLivePeladas(): { peladas: LivePelada[]; recarregar: () => void } {
  const { user } = useAuth();
  const [peladas, setPeladas] = useState<LivePelada[]>([]);

  const recarregar = useCallback(async () => {
    if (!user) {
      setPeladas([]);
      return;
    }

    // 1) Jogos em que eu confirmei presença.
    const { data: atts } = await supabase
      .from('attendances')
      .select('court_id')
      .eq('user_id', user.id);

    const ids = [...new Set((atts ?? []).map((a) => a.court_id))];
    if (ids.length === 0) {
      setPeladas([]);
      return;
    }

    // 2) Desses, os que estão "rolando" (não finalizados).
    const nowIso = new Date().toISOString();
    const { data: courts } = await supabase
      .from('courts')
      .select('id, nome_local, status, data_hora, series_id')
      .in('id', ids)
      .neq('status', 'finished');

    const rolando = (courts ?? []).filter(
      (c) => c.status === 'live' || (c.status === 'scheduled' && c.data_hora <= nowIso),
    );

    setPeladas(
      rolando.map((c) => ({ id: c.id, nome_local: c.nome_local, series_id: c.series_id ?? null })),
    );
  }, [user]);

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  return { peladas, recarregar };
}
