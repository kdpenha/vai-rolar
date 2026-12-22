import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

/*
 * useFinishedPeladas — peladas que o usuário LOGADO jogou (tem presença) e que
 * acabaram de ENCERRAR. Base do aviso (modal estilo changelog) que, ao abrir o
 * app, pergunta se o jogador quer GERAR O RESUMO da pelada para postar nas redes
 * (ver helpful/funcionalidades.md -> "Aviso de resumo quando a pelada acaba").
 *
 * "Encerrada" aqui = encerramento REAL no banco: status = 'finished' (terminada
 * manualmente pelo dono/gerente, que também é o evento que dispara o push/aviso
 * 'pelada_fim'). Usamos esse sinal — e não a regra das 5h do peladaEncerrada —
 * porque é um marco com data certa (`ended_at`), o que deixa definir uma janela
 * de "acabou de acontecer".
 *
 * Janela: só peladas encerradas nas ÚLTIMAS 48h entram no aviso. Isso evita:
 *   - perguntar sobre jogos antigos quando a feature estreia;
 *   - encher a tela de avisos quando o usuário passa dias sem abrir o app.
 *
 * Cobre peladas AVULSAS e RECORRENTES (qualquer linha de courts com minha
 * attendance). Visitante deslogado -> lista vazia (não consulta o banco).
 */

export interface FinishedPelada {
  id: string;
  nome_local: string;
  ended_at: string | null; // quando encerrou (para ordenar / contexto)
}

// Quanto tempo depois de encerrar a pelada ainda rende o aviso de resumo (48h).
const JANELA_MS = 48 * 60 * 60 * 1000;

export function useFinishedPeladas(): { peladas: FinishedPelada[]; recarregar: () => void } {
  const { user } = useAuth();
  const [peladas, setPeladas] = useState<FinishedPelada[]>([]);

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

    // 2) Desses, os encerrados de verdade (status 'finished') na janela recente.
    //    `ended_at` é sempre preenchido ao finalizar (ver services/supabase/finish.tsx),
    //    então a comparação por janela é confiável.
    const corteIso = new Date(Date.now() - JANELA_MS).toISOString();
    const { data: courts } = await supabase
      .from('courts')
      .select('id, nome_local, ended_at, status')
      .in('id', ids)
      .eq('status', 'finished')
      .gte('ended_at', corteIso)
      .order('ended_at', { ascending: false });

    setPeladas(
      (courts ?? []).map((c) => ({
        id: c.id,
        nome_local: c.nome_local,
        ended_at: c.ended_at ?? null,
      })),
    );
  }, [user]);

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  return { peladas, recarregar };
}
