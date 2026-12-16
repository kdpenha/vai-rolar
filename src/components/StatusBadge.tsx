import { cn } from '@/lib/utils';
import { Court } from '@/types/court';

/*
 * StatusBadge — pill que mostra o status "ao vivo" do jogo.
 *
 * Mesma linguagem visual do NivelBadge (pill tingida com tokens semânticos),
 * com três estados possíveis:
 *   - 'live'      -> "Rolando agora" (ponto pulsante, cor do token `live`)
 *   - 'scheduled' -> "Agendado" (cor de acento/primary)
 *   - 'finished'  -> "Encerrado" (cor do token `finished`)
 *
 * O status efetivo é calculado a partir do `court`, replicando a mesma regra
 * usada nos feeds (ver §6 do CLAUDE.md): um jogo 'scheduled' cujo horário já
 * passou é tratado como "rolando".
 */

type EffectiveStatus = 'live' | 'scheduled' | 'finished';

/**
 * Calcula o status efetivo do jogo para exibição.
 * - 'finished' se já foi encerrado;
 * - 'live' se está marcado como live OU é um agendado cujo horário já chegou;
 * - 'scheduled' caso contrário (agendado para o futuro).
 */
export function getEffectiveStatus(court: Court): EffectiveStatus {
  if (court.status === 'finished') return 'finished';
  if (court.status === 'live') return 'live';
  if (court.data_hora <= new Date().toISOString()) return 'live';
  return 'scheduled';
}

// Configuração visual (rótulo, classes da pill e se o ponto pulsa) por status.
const statusConfig: Record<EffectiveStatus, { label: string; styles: string; pulse: boolean }> = {
  live: {
    label: 'Rolando agora',
    styles: 'border-live/40 bg-live/15 text-live',
    pulse: true,
  },
  scheduled: {
    label: 'Agendado',
    styles: 'border-primary/40 bg-primary/15 text-primary',
    pulse: false,
  },
  finished: {
    label: 'Encerrado',
    styles: 'border-finished/40 bg-finished/15 text-finished',
    pulse: false,
  },
};

interface StatusBadgeProps {
  court: Court;
  className?: string;
}

export default function StatusBadge({ court, className }: StatusBadgeProps) {
  const status = getEffectiveStatus(court);
  const { label, styles, pulse } = statusConfig[status];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        styles,
        className,
      )}
    >
      {/* Ponto de status — usa a cor do texto atual (bg-current) e pulsa quando ao vivo. */}
      <span className={cn('h-1.5 w-1.5 rounded-full bg-current', pulse && 'animate-pulse')} />
      {label}
    </span>
  );
}
