import { cn } from '@/lib/utils';
import { Nivel } from '@/types/level';

/*
 * NivelBadge — pill que mostra o nível do jogo (Iniciante / Intermediário / Rachão).
 *
 * Segue o padrão "badge/pill tingida" do design system (ver §6.1 do CLAUDE.md):
 * borda + fundo translúcidos na cor do nível, em vez de cor sólida chapada.
 * Usa exclusivamente os tokens semânticos de nível (level-iniciante/intermediario/rachao),
 * portanto funciona automaticamente nos temas claro e escuro.
 */

// Estilo (borda/fundo/texto) de cada nível. As classes são escritas por extenso
// para que o scanner de conteúdo do Tailwind as gere no build (classes dinâmicas
// montadas por concatenação não seriam detectadas).
const nivelStyles: Record<Nivel, string> = {
  iniciante: 'border-level-iniciante/40 bg-level-iniciante/15 text-level-iniciante',
  intermediario: 'border-level-intermediario/40 bg-level-intermediario/15 text-level-intermediario',
  rachao: 'border-level-rachao/40 bg-level-rachao/15 text-level-rachao',
};

// Rótulo exibido para cada nível (pt-BR).
const nivelLabels: Record<Nivel, string> = {
  iniciante: 'Iniciante',
  intermediario: 'Intermediário',
  rachao: 'Rachão',
};

interface NivelBadgeProps {
  nivel: Nivel;
  className?: string;
}

export default function NivelBadge({ nivel, className }: NivelBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        nivelStyles[nivel],
        className,
      )}
    >
      {nivelLabels[nivel]}
    </span>
  );
}
