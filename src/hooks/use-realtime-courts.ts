import { useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';

/**
 * useRealtimeCourts — mantém os feeds de jogos atualizados em tempo real, sem reload.
 *
 * POR QUÊ: a contagem de "confirmados" (tabela `attendances`) e o status "ao vivo"
 * de um jogo (tabela `courts`: scheduled -> live -> finished) mudam a partir de
 * AÇÕES DE OUTROS USUÁRIOS. Sem Realtime, só apareceriam depois de um reload /
 * nova busca. Este hook assina as mudanças via Supabase Realtime e chama um
 * callback de recarga (o próprio `fetchData` do feed), que relê as views
 * `courts_proximos`/`courts_rolando` e as presenças.
 *
 * DETALHE IMPORTANTE: o Realtime do Supabase só emite eventos de TABELAS, não de
 * VIEWS. Como os feeds leem das views que colapsam as séries recorrentes, aqui
 * assinamos as TABELAS-BASE (`courts` e `attendances`) e, a cada mudança,
 * disparamos o refetch — que passa pelas views normalmente.
 *
 * - `onChange`: o que fazer quando algo muda (tipicamente recarregar o feed de
 *   forma SILENCIOSA, sem piscar o skeleton). Guardado em `ref` para não precisar
 *   reassinar o canal a cada render (o `fetchData` é recriado todo render).
 * - `options.courtId`: quando presente, escopa a assinatura a UM jogo (usado na
 *   página /jogo/:id). Sem ele, ouve todos os jogos/presenças (feeds da Home).
 * - `options.enabled`: permite desligar a assinatura (padrão: ligada).
 *
 * As mudanças são "debounced" (~400ms): uma única ação costuma gerar mais de um
 * evento (ex.: entrar no jogo = 1 insert em attendances) e, em rajadas, evita
 * refetchs repetidos.
 */
export function useRealtimeCourts(
  onChange: () => void,
  options: { courtId?: string; enabled?: boolean } = {},
) {
  const { courtId, enabled = true } = options;

  // Mantém o callback mais recente sem forçar reassinatura do canal.
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!enabled) return;

    // Agrupa eventos próximos no tempo num único refetch (ver nota acima).
    let timer: ReturnType<typeof setTimeout> | null = null;
    const agendarRefetch = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => onChangeRef.current(), 400);
    };

    // Filtro opcional por jogo (página /jogo/:id). No feed geral fica sem filtro.
    const filtroCourts = courtId ? `id=eq.${courtId}` : undefined;
    const filtroAttendances = courtId ? `court_id=eq.${courtId}` : undefined;

    const canal = supabase
      .channel(`courts-realtime-${courtId ?? 'feed'}`)
      // Status do jogo (incl. virar "ao vivo"/finalizado), criação e remoção.
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'courts', filter: filtroCourts },
        agendarRefetch,
      )
      // Confirmações de presença (entra/sai) -> contagem de "confirmados".
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'attendances', filter: filtroAttendances },
        agendarRefetch,
      )
      .subscribe();

    return () => {
      if (timer) clearTimeout(timer);
      supabase.removeChannel(canal);
    };
  }, [courtId, enabled]);
}
