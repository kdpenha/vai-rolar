import { CSSProperties } from 'react';
import { Badge } from '@/types/badge';
import { cn } from '@/lib/utils';

/*
 * BadgeChip — renderiza UMA badge (distintivo) com o estilo que o admin definiu:
 * cor de texto, fundo, borda e, opcionalmente, "brilho" (glow pulsante).
 *
 * As cores vêm do banco como HEX e são aplicadas via estilo inline (são dado
 * escolhido pelo admin, não tokens de tema — exceção consciente à regra de ouro
 * de estilo do projeto; ver funcionalidades.md).
 *
 * O brilho usa a classe utilitária `.badge-glow` (keyframes em index.css) e a
 * variável CSS --badge-glow com a cor do glow (cai na borda quando não definida).
 */

interface BadgeChipProps {
  badge: Badge;
  size?: 'sm' | 'md';
  className?: string;
}

export default function BadgeChip({ badge, size = 'sm', className }: BadgeChipProps) {
  const style: CSSProperties = {
    color: badge.text_color,
    backgroundColor: badge.bg_color,
    borderColor: badge.border_color,
    // Variável lida pela animação de brilho (só surte efeito com .badge-glow).
    ['--badge-glow' as string]: badge.glow_color ?? badge.border_color,
  };

  return (
    <span
      title={badge.descricao ?? badge.label}
      style={style}
      className={cn(
        'inline-flex items-center gap-1 rounded-full border font-semibold leading-none',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        badge.glow && 'badge-glow',
        className,
      )}
    >
      {badge.icon && <span aria-hidden="true">{badge.icon}</span>}
      <span>{badge.label}</span>
    </span>
  );
}
