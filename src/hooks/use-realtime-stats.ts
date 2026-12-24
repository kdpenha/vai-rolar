import { useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';

/**
 * useRealtimeStats — mantém a seção de estatísticas/partidas de UMA pelada
 * atualizada em tempo real, sem reload (sem F5).
 *
 * POR QUÊ: numa pelada, VÁRIAS pessoas lançam/editam os próprios números ao mesmo
 * tempo, criam/encerram partidas, denunciam e votam (fominha/joga sujo). Tudo isso
 * vem de AÇÕES DE OUTROS USUÁRIOS — sem Realtime, só apareceria depois de recarregar
 * a página, e quem estivesse digitando ao mesmo tempo veria dados defasados.
 *
 * Este hook assina, ESCOPADO AO `courtId`, as tabelas que alimentam o CourtStats:
 *   - `partidas`       — criar/encerrar/reabrir/excluir partida;
 *   - `partida_stats`  — lançamentos (pontos/assist/etc.) de cada jogador;
 *   - `stat_reports`        — denúncias por partida (anulam um lançamento);
 *   - `pelada_stat_reports` — denúncias da pelada inteira (anulam TUDO do jogador);
 *   - `pelada_votes`        — votos de fominha/joga sujo (penalidade de MVP).
 * A cada evento, dispara o `onChange` (o `carregar` do CourtStats, que é SILENCIOSO
 * — não pisca o skeleton).
 *
 * `onChange` é guardado em `ref` para não reassinar o canal a cada render (o
 * `carregar` é recriado todo render). Os eventos são "debounced" (~400ms): uma
 * única ação costuma gerar mais de um evento (ex.: mover um voto = delete + insert)
 * e, em rajadas, evita refetchs repetidos.
 *
 * ⚠️ Depende de as tabelas estarem na publicação `supabase_realtime` (migration
 * `20261223_realtime_stats.sql`) e do Realtime ligado no projeto. Sem isso, o app
 * segue funcionando — só volta a depender de reload para atualizar.
 */
export function useRealtimeStats(
  onChange: () => void,
  options: { courtId: string; enabled?: boolean },
) {
  const { courtId, enabled = true } = options;

  // Mantém o callback mais recente sem forçar reassinatura do canal.
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!enabled || !courtId) return;

    // Agrupa eventos próximos no tempo num único refetch (ver nota acima).
    let timer: ReturnType<typeof setTimeout> | null = null;
    const agendarRefetch = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => onChangeRef.current(), 400);
    };

    const filtro = `court_id=eq.${courtId}`;
    const tabelas = ['partidas', 'partida_stats', 'stat_reports', 'pelada_stat_reports', 'pelada_votes'] as const;

    let canal = supabase.channel(`stats-realtime-${courtId}`);
    tabelas.forEach((table) => {
      canal = canal.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: filtro },
        agendarRefetch,
      );
    });
    canal.subscribe();

    return () => {
      if (timer) clearTimeout(timer);
      supabase.removeChannel(canal);
    };
  }, [courtId, enabled]);
}
