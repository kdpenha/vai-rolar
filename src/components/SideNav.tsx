import { cn } from '@/lib/utils';
import { CalendarClock, Flame, History, Repeat, LucideIcon } from 'lucide-react';

/*
 * SideNav — menu lateral de navegação entre os feeds da Home
 * ("Próximos Jogos" e "Rolando Agora"), substituindo as antigas abas.
 *
 * Responsivo:
 *   - em telas md+ vira uma coluna vertical (menu lateral de fato);
 *   - em telas pequenas colapsa para uma linha de botões lado a lado,
 *     mantendo a usabilidade até a Etapa 4 (bottom nav mobile).
 *
 * Usa apenas tokens semânticos do tema (primary/muted/foreground), funcionando
 * em tema claro e escuro, e marca o item ativo com a "pill tingida" do design
 * system (border-primary/40 bg-primary/15 text-primary).
 */

// Identificador de cada seção/feed da Home.
export type HomeView = 'upcoming' | 'live' | 'series' | 'history';

interface NavItem {
  value: HomeView;
  label: string;
  icon: LucideIcon;
}

const items: NavItem[] = [
  { value: 'upcoming', label: 'Próximos Jogos', icon: CalendarClock },
  { value: 'live', label: 'Rolando Agora', icon: Flame },
  { value: 'series', label: 'Minhas Recorrentes', icon: Repeat },
  { value: 'history', label: 'Histórico', icon: History },
];

interface SideNavProps {
  active: HomeView;
  onChange: (view: HomeView) => void;
  className?: string;
  showPersonal?: boolean;
}

const PERSONAL_VIEWS: HomeView[] = ['series', 'history'];

export default function SideNav({ active, onChange, className, showPersonal = true }: SideNavProps) {
  const visibleItems = showPersonal
    ? items
    : items.filter((i) => !PERSONAL_VIEWS.includes(i.value));

  return (
    <nav
      aria-label="Seções de jogos"
      className={cn('flex gap-2 md:flex-col md:gap-1', className)}
    >
      {visibleItems.map(({ value, label, icon: Icon }) => {
        const isActive = active === value;

        return (
          <button
            key={value}
            type="button"
            onClick={() => onChange(value)}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'flex flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors md:flex-none md:justify-start',
              isActive
                ? 'border-primary/40 bg-primary/15 text-primary'
                : 'border-transparent text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
