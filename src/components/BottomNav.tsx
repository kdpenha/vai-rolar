import { cn } from '@/lib/utils';
import { CalendarClock, Flame, History, Repeat, User, LucideIcon } from 'lucide-react';
import { HomeView } from './SideNav';

/*
 * BottomNav — barra de navegação inferior, exclusiva para mobile (md:hidden).
 *
 * Complementa o SideNav (que só aparece no desktop): no celular a navegação
 * entre os feeds fica fixa no rodapé, no padrão de app nativo.
 *
 * Itens:
 *   - Próximos / Rolando / Histórico -> trocam a `view` exibida na Home;
 *   - Perfil -> abre o modal de perfil (via callback `onProfile`), já que
 *     perfil é um diálogo e não um feed.
 *
 * Usa apenas tokens semânticos (primary/muted/foreground/border/background),
 * funcionando em tema claro e escuro.
 */

interface BottomNavProps {
  active: HomeView;
  onChange: (view: HomeView) => void;
  onProfile: () => void;
  showPersonal?: boolean;
}

// Itens que correspondem a um feed (trocam a view). Rótulos curtos para caber 4 colunas.
const viewItems: { value: HomeView; label: string; icon: LucideIcon; personal?: boolean }[] = [
  { value: 'upcoming', label: 'Próximos', icon: CalendarClock },
  { value: 'live', label: 'Rolando', icon: Flame },
  { value: 'series', label: 'Séries', icon: Repeat, personal: true },
  { value: 'history', label: 'Histórico', icon: History, personal: true },
];

// Classes compartilhadas por todos os botões da barra.
const itemClass =
  'flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-xs font-medium transition-colors';

export default function BottomNav({ active, onChange, onProfile, showPersonal = true }: BottomNavProps) {
  const visibleItems = showPersonal ? viewItems : viewItems.filter((i) => !i.personal);

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 flex items-stretch border-t border-border bg-background/90 backdrop-blur-md md:hidden"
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
              itemClass,
              isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon className="h-5 w-5" />
            {label}
          </button>
        );
      })}

      {/* Perfil abre um modal, portanto nunca fica "ativo" como os feeds. */}
      <button
        type="button"
        onClick={onProfile}
        className={cn(itemClass, 'text-muted-foreground hover:text-foreground')}
      >
        <User className="h-5 w-5" />
        Perfil
      </button>
    </nav>
  );
}
